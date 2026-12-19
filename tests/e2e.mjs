// End-to-end walkthrough in a real browser, at desktop and phone sizes.
// Run with: npm run build && npm run test:e2e   (starts the app itself)
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import ExcelJS from "exceljs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
const PORT = 3111;
const BASE = `http://localhost:${PORT}`;
const sizes = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const MENU = ["Students", "Schedule", "Messages", "Assignments", "Videos", "Mock tests", "Invoices", "Settings"];
const BANNED = ["Overview", "Progress", "Updates", "issue"];

// A lesson for Rowan tomorrow at 9am, so a parent's "next lesson" has something certain to show.
const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
// A date to finish work by that is always a few days ahead, and how the family sees it written.
const dueDay = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
const dueDayWords = new Date(`${dueDay}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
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

    // The menu sits in its own narrow column on the left and the page fills the rest, at every
    // computer width and even when a browser extension injects an element into the page.
    // (On 13 Dec an extension on the client's machine did exactly that, and because the grid
    // placed its children by order, the menu took the wide column and the page was squeezed
    // into the narrow one. Both are now pinned to their own column.)
    const frame = async () => {
      const box = await page.evaluate(() => {
        const rect = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width) }; };
        return { menu: rect(document.querySelector("aside")), page: rect(document.querySelector("main")) };
      });
      return box;
    };
    const injectStray = () => page.evaluate(() => {
      const stray = document.createElement("div");
      stray.setAttribute("data-stray", "1");
      document.querySelector("aside").parentElement.prepend(stray);
    });
    const clearStray = () => page.evaluate(() => document.querySelectorAll("[data-stray]").forEach((n) => n.remove()));
    // Computer widths only, and the window goes back to this run's own size afterwards. (Until
    // 19 Dec this left the window at 1440 wide, so the "phone" run of the tutor screens was
    // quietly being checked at computer width.)
    for (const width of label === "desktop" ? [1024, 1280, 1440, 1680] : []) {
      await page.setViewportSize({ width, height: 900 });
      for (const injected of [false, true]) {
        if (injected) await injectStray();
        await page.waitForTimeout(120);
        const { menu: m, page: p } = await frame();
        const where = `at ${width}px${injected ? " with an injected element" : ""}`;
        assert.ok(m.x < p.x, `the menu must sit left of the page ${where} (menu x=${m.x}, page x=${p.x})`);
        assert.ok(m.w < p.w, `the menu must be narrower than the page ${where} (menu ${m.w}px, page ${p.w}px)`);
        assert.ok(m.w < 340, `the menu must stay a narrow column ${where} (it was ${m.w}px)`);
        assert.ok(p.w > width * 0.55, `the page must fill the rest ${where} (it was ${p.w}px of ${width}px)`);
        await clearStray();
      }
    }
    await page.setViewportSize(size);
    assert.deepEqual(page.viewportSize(), size, "the walkthrough must run at the size it says it does");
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
    for (const s of ["schedule", "messages", "assignments", "videos", "mock-tests", "invoices"]) {
      await page.goto(`${BASE}/tutor/${s}`);
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.waitForLoadState("networkidle");
      await page.locator("[aria-busy=true]").waitFor({ state: "detached" });
      // Every tab in a row of tabs is fully on screen, so none is cut off or hidden off the
      // edge of a phone (on 19 Dec "To mark" and "Lesson notices" were).
      const cutOff = await page.evaluate(() =>
        [...document.querySelectorAll('main nav[aria-label$="ists"] a')]
          .filter((tab) => tab.getBoundingClientRect().right > window.innerWidth || tab.getBoundingClientRect().left < 0)
          .map((tab) => tab.textContent.trim()),
      );
      assert.deepEqual(cutOff, [], `${label} ${s}: every tab must be fully on screen`);
      await shot(page, `tutor-${s}`);
    }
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
    await page.getByLabel("Title", { exact: true }).fill("No lesson next Monday");
    await page.getByLabel("Message", { exact: true }).fill("I am away on Monday 14 December, so there is no lesson that day.\nWe carry on as normal the week after.");
    await page.waitForTimeout(400); // let the colour change on the button finish before the picture
    await shot(page, "tutor-message-write");
    await noOverflow(page, "write a message");
    await page.goto(`${BASE}/tutor/messages?show=notices`);
    await page.getByRole("heading", { name: "Prepare notices for parents" }).waitFor();
    await noOverflow(page, "lesson notices");
    if (label === "desktop") await messagesWalkthrough(browser, page, shot);

    // The library and giving worksheets to students.
    await page.goto(`${BASE}/tutor/assignments`);
    await page.getByRole("heading", { name: "In the library" }).waitFor();
    await page.getByText("Fractions practice").first().waitFor();
    await noOverflow(page, "library");
    if (label === "desktop") {
      await libraryWalkthrough(browser, page, shot);
      await workWalkthrough(browser, page, shot);
    } else {
      await page.goto(`${BASE}/tutor/assignments?show=mark`);
      await page.getByRole("heading", { name: "Nothing handed in yet" }).waitFor();
      await shot(page, "tutor-to-mark-empty");
      await noOverflow(page, "to mark");
      await page.goto(`${BASE}/tutor/assignments?show=sent`);
      await page.getByText("Show who has opened it").first().click();
      await page.getByText(/Opened by Hazel Oakley, /).waitFor();
      await shot(page, "tutor-assignments-sent");
      await noOverflow(page, "given to students");
    }

    // Videos: the same library, for lesson videos.
    await page.goto(`${BASE}/tutor/videos`);
    await page.getByRole("heading", { name: "In the library" }).waitFor();
    await page.getByText("The nine times table trick").first().waitFor();
    await noOverflow(page, "videos");
    if (label === "desktop") await videoWalkthrough(browser, page, shot);

    // Mock tests: writing them.
    await page.goto(`${BASE}/tutor/mock-tests`);
    await page.getByRole("heading", { name: "Maths mock test 1" }).waitFor();
    await noOverflow(page, "mock tests");
    {
      const { data: sample } = await (await asTutor()).from("mock_tests").select("id").eq("title", "Maths mock test 1").single();
      await page.goto(`${BASE}/tutor/mock-tests/${sample.id}`);
      await page.getByRole("heading", { name: "Question 6" }).waitFor();
      await page.waitForLoadState("networkidle");
      await shot(page, "tutor-test-editor");
      await noOverflow(page, "test editor");
      await page.goto(`${BASE}/tutor/mock-tests/${sample.id}/preview?answers=1`);
      await page.getByText("Accepted: 27").waitFor();
      await shot(page, "tutor-test-preview");
      await noOverflow(page, "test preview");
    }
    if (label === "desktop") await testWalkthrough(page, shot);
    if (label === "desktop") await sittingWalkthrough(browser, page, shot);

    // Invoices and the settings behind them, then the data protection tools.
    if (label === "desktop") {
      await invoiceWalkthrough(browser, page, shot);
      await dataWalkthrough(browser, page, shot);
    } else {
      await page.goto(`${BASE}/tutor/invoices?month=2027-01`);
      await page.getByRole("heading", { name: "January 2027" }).waitFor();
      await page.getByText(/students have lessons and no invoice yet/).waitFor();
      await shot(page, "tutor-invoices");
      await noOverflow(page, "invoices");
      await page.goto(`${BASE}/tutor/settings`);
      await page.getByRole("heading", { name: "Price of a lesson" }).waitFor();
      await shot(page, "tutor-settings-details");
      await noOverflow(page, "settings");
    }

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
 * The library as the tutor would use it: add a file, find it, edit it, give two worksheets to
 * one student, check that family (and only that family) can open the file, see it recorded
 * as opened, take it back, remove the file.
 */
async function libraryWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const tidy = async () => {
    const { data: mine } = await supabase.from("library_items").select("id, file_path").like("file_name", "e2e-%");
    await supabase.from("assignments").delete().in("note", ["Please try these two before Friday.", "Ten minutes of practice each day."]);
    if (mine?.length) {
      await supabase.from("library_items").delete().in("id", mine.map((item) => item.id));
      await supabase.storage.from("library").remove(mine.map((item) => item.file_path));
    }
    await supabase.from("library_folders").delete().eq("name", "Spelling");
  };
  await tidy();
  const hazelCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  try {
    await page.goto(`${BASE}/tutor/assignments`);
    await page.waitForLoadState("networkidle");

    // Finding things: search, then a folder.
    await page.getByLabel("Search the library").fill("fractions year 5");
    await page.getByText("1 of 6").waitFor();
    await page.getByLabel("Search the library").fill("");
    await page.getByRole("button", { name: /^Maths/ }).click();
    await page.getByText("2 of 6").waitFor();
    await page.getByRole("button", { name: /^All/ }).click();

    // Adding: a worksheet, and a file of a kind the library does not take.
    const pdf = readFileSync("supabase/sample-files/odd-one-out.pdf");
    await page.getByLabel("Choose files to add").setInputFiles([
      { name: "e2e-spelling_list-week-1.pdf", mimeType: "application/pdf", buffer: pdf },
      { name: "e2e-program.exe", mimeType: "application/octet-stream", buffer: Buffer.from("x") },
    ]);
    await page.getByText(/This kind of file cannot be added/).waitFor();
    assert.equal(await page.getByLabel("Title for e2e-spelling_list-week-1.pdf").inputValue(), "E2e spelling list week 1");
    await page.getByLabel("Title for e2e-spelling_list-week-1.pdf").fill("Spelling list, week 1");
    await page.getByLabel("Folder", { exact: true }).fill("Spelling");
    await page.getByLabel("Topic (optional)").fill("Spelling");
    await page.getByLabel("Year group (optional)").selectOption("Year 5");
    await shot(page, "tutor-library-adding");
    await page.getByRole("button", { name: "Add 1 file to the library" }).click();
    await page.getByText("1 file added to the library.").waitFor();
    await page.getByText("Spelling list, week 1").waitFor();
    await page.getByRole("button", { name: /^Spelling/ }).waitFor();
    const { data: stored } = await supabase.from("library_items").select("id, file_path, size_bytes, mime_type").eq("title", "Spelling list, week 1").single();
    assert.equal(stored.size_bytes, pdf.length, "the stored size is read back from storage");
    assert.equal(stored.mime_type, "application/pdf");

    // Editing the details does not touch the file.
    await page.getByRole("button", { name: "Edit Spelling list, week 1" }).click();
    await page.getByLabel("Title", { exact: true }).fill("Spelling list, week one");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Spelling list, week one").waitFor();

    // The tutor can open any file in the library.
    const own = await page.request.get(`${BASE}/files/${stored.id}?from=library`);
    assert.equal(own.status(), 200);
    assert.ok((await own.body()).subarray(0, 4).toString() === "%PDF");

    // Tick two worksheets and give them to one student.
    await page.getByLabel("Choose Spelling list, week one").check();
    await page.getByLabel("Choose Sequences").check();
    await page.getByText("2 worksheets chosen").waitFor();
    await shot(page, "tutor-library");
    await page.getByRole("region", { name: "Chosen worksheets" }).getByRole("link", { name: "Give to students" }).click();
    await page.getByRole("heading", { name: "Give to students", level: 1 }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Note for the family (optional)").fill("Please try these two before Friday.");
    await page.getByLabel("To finish by (optional)").fill(dueDay);
    await page.getByLabel(/Rowan Oakley/).check();
    await page.waitForTimeout(300);
    await shot(page, "tutor-assign");
    await page.getByLabel(/Rowan Oakley/).uncheck();
    await page.getByRole("button", { name: "Give to students" }).click();
    await page.locator("form [role=alert]").waitFor();
    assert.match(await page.locator("form [role=alert]").innerText(), /at least one student/);
    assert.equal(await page.getByLabel("Note for the family (optional)").inputValue(), "Please try these two before Friday.");
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    await page.getByText("2 worksheets given to 1 student.").waitFor();

    // Rowan's parent sees both, marked New, and can open the file. It is recorded.
    const hazel = await hazelCtx.newPage();
    await signIn(hazel, "hazel.oakley@sample.example");
    await hazel.waitForURL(`${BASE}/home`);
    await hazel.getByRole("heading", { name: "Rowan's worksheets" }).waitFor();
    await hazel.getByText("Please try these two before Friday.").first().waitFor();
    await hazel.getByText(`To finish by ${dueDayWords}`).first().waitFor();
    // The two new worksheets, plus the sample video nobody has watched yet.
    assert.equal(await hazel.getByText("New", { exact: true }).count(), 3);
    const over = await hazel.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, `worksheets must fit a phone screen (overflow ${over}px)`);
    {
      const before = hazel.viewportSize();
      const height = await hazel.evaluate(() => document.documentElement.scrollHeight);
      await hazel.setViewportSize({ width: before.width, height });
      await hazel.screenshot({ path: "tests/screens/phone-parent-home-worksheets.png" });
      await hazel.setViewportSize(before);
    }
    const href = await hazel.getByRole("link", { name: "Open Spelling list, week one to read or print" }).getAttribute("href");
    const opened = await hazelCtx.request.get(`${BASE}${href}`);
    assert.equal(opened.status(), 200);
    assert.equal(opened.headers()["content-type"], "application/pdf");
    assert.ok((await opened.body()).subarray(0, 4).toString() === "%PDF", "the family receives the real file");
    const saved = await hazelCtx.request.get(`${BASE}${href}?download=1`);
    assert.match(saved.headers()["content-disposition"] ?? "", /attachment/);
    // The library itself stays closed to her, even with the right address.
    assert.equal((await hazelCtx.request.get(`${BASE}/files/${stored.id}?from=library`)).status(), 404);

    // Another family cannot open it, even with the exact address.
    {
      const ctx = await browser.newContext();
      const other = await ctx.newPage();
      await signIn(other, "jasper.birch@sample.example");
      await other.waitForURL(`${BASE}/home`);
      assert.equal((await ctx.request.get(`${BASE}${href}`)).status(), 404, "another family must not open it");
      assert.ok(!(await other.locator("body").innerText()).includes("Spelling list"), "another family must not see it");
      await ctx.close();
    }
    // Nor can someone who is not signed in.
    {
      const ctx = await browser.newContext();
      const anon = await ctx.request.get(`${BASE}${href}`, { maxRedirects: 0 });
      assert.equal(anon.status(), 307);
      assert.match(anon.headers().location, /\/login$/);
      await ctx.close();
    }

    // The tutor sees who opened what, here and on the student's page.
    await page.goto(`${BASE}/tutor/assignments?show=sent`);
    await page.getByText("1 of 2 opened").waitFor();
    await page.getByText("Show who has opened it").first().click();
    await page.getByText(/Opened by Hazel Oakley, /).first().waitFor();
    await page.getByText("Your note: Please try these two before Friday.").waitFor();
    await shot(page, "tutor-assignments-sent");
    const { data: rowan } = await supabase.from("students").select("id").eq("full_name", "Rowan Oakley").single();
    await page.goto(`${BASE}/tutor/students/${rowan.id}`);
    await page.getByRole("heading", { name: "Worksheets given to Rowan" }).waitFor();
    await page.getByText("3 given, 2 opened").waitFor();
    await shot(page, "tutor-student-work");

    // Taking one back, then the rest. The family loses the file at once; the library keeps it.
    await page.goto(`${BASE}/tutor/assignments?show=sent`);
    await page.getByText("Show who has opened it").first().click();
    await page.getByRole("button", { name: "Take Spelling list, week one back from Rowan Oakley" }).click();
    await page.getByRole("button", { name: "Take Spelling list, week one back from Rowan Oakley" }).waitFor({ state: "detached" });
    assert.equal((await hazelCtx.request.get(`${BASE}${href}`)).status(), 404, "taken back means no access");
    const { data: kept } = await supabase.from("library_items").select("id").eq("id", stored.id);
    assert.equal(kept.length, 1, "the library still has the file");
    await page.getByRole("button", { name: "Take all of this back" }).first().click();
    await page.getByRole("button", { name: "Yes, take it back" }).click();
    await page.getByText("Your note: Please try these two before Friday.").waitFor({ state: "detached" });

    // A repeat: the same worksheet again every day, three times, from the one stored file.
    const { data: lib } = await supabase.from("library_items").select("id, title").in("title", ["Sequences", "Synonyms, set 1"]);
    const sequences = lib.find((item) => item.title === "Sequences").id;
    await page.goto(`${BASE}/tutor/assignments/assign?items=${sequences}`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByLabel("Note for the family (optional)").fill("Ten minutes of practice each day.");
    await page.getByLabel("Give it again").selectOption("Every day");
    await page.getByLabel("How many times in all").fill("1");
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    assert.equal(await page.getByLabel("How many times in all").evaluate((el) => el.validity.valid), false, "a repeat needs at least 2 times");
    await page.getByLabel("How many times in all").fill("3");
    await page.getByText("3 times:").waitFor();
    await page.waitForTimeout(300);
    await shot(page, "tutor-assign-repeat");
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    await page.getByText("1 worksheet given to 1 student, 3 times. Each one appears on its date.").waitFor();
    const { data: made } = await supabase.from("assignments").select("available_on, occurrence, occurrences, repeat_days").eq("note", "Ten minutes of practice each day.").order("occurrence");
    assert.equal(made.length, 3);
    const dayMs = 86400000;
    assert.deepEqual(made.map((row) => (Date.parse(row.available_on) - Date.parse(made[0].available_on)) / dayMs), [0, 1, 2]);
    assert.ok(made.every((row) => row.occurrences === 3 && row.repeat_days === 1));

    // The family sees today's one only. The others arrive on their dates.
    await hazel.reload();
    await hazel.getByText("Ten minutes of practice each day.").waitFor();
    assert.equal(await hazel.getByText("Ten minutes of practice each day.").count(), 1, "only the one whose date has arrived");
    await hazel.getByText(/1 of 3/).waitFor();
    {
      const before = hazel.viewportSize();
      const height = await hazel.evaluate(() => document.documentElement.scrollHeight);
      await hazel.setViewportSize({ width: before.width, height });
      await hazel.screenshot({ path: "tests/screens/phone-parent-home-repeat.png" });
      await hazel.setViewportSize(before);
    }

    // The tutor sees the repeat as one entry, with what is still to come, and can stop it.
    await page.getByText("Repeats every day, 3 times").waitFor();
    await page.getByText("0 of 1 opened, 2 still to come").waitFor();
    await page.getByText("Show who has opened it").first().click();
    await page.getByText("Still to come", { exact: true }).waitFor();
    await shot(page, "tutor-assignments-repeat");
    await page.getByRole("button", { name: "Stop the repeat" }).click();
    await page.getByRole("button", { name: "Yes, stop it" }).click();
    await page.getByText("Still to come", { exact: true }).waitFor({ state: "detached" });
    const { data: remaining } = await supabase.from("assignments").select("occurrence").eq("note", "Ten minutes of practice each day.");
    assert.deepEqual(remaining.map((row) => row.occurrence), [1], "what the family already has stays");

    // The record for one worksheet: everyone who has had it.
    await page.goto(`${BASE}/tutor/assignments/item/${sequences}`);
    await page.getByRole("heading", { name: "Sequences", level: 1 }).waitFor();
    await page.getByRole("link", { name: "Rowan Oakley" }).waitFor();
    await page.getByText("Not opened yet").waitFor();
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, "worksheet record fits the screen");
    const timesTables = (await supabase.from("library_items").select("id").eq("title", "Times tables sheet").single()).data.id;
    await page.goto(`${BASE}/tutor/assignments/item/${timesTables}`);
    await page.getByRole("link", { name: "Ash Birch" }).waitFor();
    await page.getByRole("link", { name: "Willow Birch" }).waitFor();
    await shot(page, "tutor-worksheet-record");

    // A reminder before giving a student something they already have. It does not block.
    await page.goto(`${BASE}/tutor/assignments/assign?items=${lib.find((item) => item.title === "Synonyms, set 1").id}`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByText(/Rowan Oakley has had Synonyms, set 1/).waitFor();
    await page.getByLabel(/Ash Birch/).check();
    assert.ok(!(await page.locator("body").innerText()).includes("Ash Birch has had"), "no reminder for a student who has not had it");

    // Removing a file from the library removes it from storage too.
    await page.goto(`${BASE}/tutor/assignments`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Edit Spelling list, week one" }).click();
    await page.getByRole("button", { name: "Remove from the library" }).click();
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await page.getByText("Spelling list, week one").waitFor({ state: "detached" });
    await page.getByRole("button", { name: /^Spelling/ }).waitFor({ state: "detached" });
    const { data: left } = await supabase.storage.from("library").list(stored.file_path.split("/").slice(0, 2).join("/"));
    assert.deepEqual(left, [], "the stored file is gone");
  } finally {
    await hazelCtx.close();
    await tidy();
  }
}

/**
 * Handing work back: the tutor gives a worksheet and asks for it back, the family photographs
 * the finished page (and types, where allowed) and hands it in, another family cannot reach
 * it, the tutor marks it and returns it, the family sees the mark and comment only then, and
 * the tutor can ask for it to be done again.
 */
async function workWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const NOTE = "Please hand this one back by Friday.";
  const tidy = async () => {
    const { data: rows } = await supabase.from("assignments").select("id, work_submissions(work_uploads(file_path))").eq("note", NOTE);
    const paths = (rows ?? []).flatMap((row) => [row.work_submissions].flat().filter(Boolean).flatMap((submission) => submission.work_uploads.map((upload) => upload.file_path)));
    if (rows?.length) await supabase.from("assignments").delete().in("id", rows.map((row) => row.id));
    if (paths.length) await supabase.storage.from("work-uploads").remove(paths);
  };
  await tidy();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const other = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const tutorPhone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const family = await phone.newPage();
  const problems = [];
  family.on("pageerror", (e) => problems.push(e.message));
  const tall = async (target, name) => {
    const height = await target.evaluate(() => document.documentElement.scrollHeight);
    await target.setViewportSize({ width: 390, height: Math.max(844, height) });
    await target.screenshot({ path: `tests/screens/phone-${name}.png` });
    await target.setViewportSize({ width: 390, height: 844 });
  };
  const narrow = async (target, where) => assert.ok((await target.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `phone ${where}: horizontal overflow`);
  try {
    // ---- The tutor gives a worksheet and asks for it back ----
    await page.goto(`${BASE}/tutor/assignments?show=mark`);
    await page.getByRole("heading", { name: "Nothing handed in yet" }).waitFor();
    await shot(page, "tutor-to-mark-empty");
    const { data: sequences } = await supabase.from("library_items").select("id").eq("title", "Sequences").single();
    await page.goto(`${BASE}/tutor/assignments/assign?items=${sequences.id}`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel(/Willow Birch/).check();
    await page.getByLabel("Note for the family (optional)").fill(NOTE);
    assert.ok(await page.getByRole("radio", { name: /^No/ }).isChecked(), "handing back is off unless she asks for it");
    await page.getByRole("radio", { name: /Yes, as a photo or typed/ }).check();
    await page.getByRole("group", { name: "Do you want it handed back to you?" }).scrollIntoViewIfNeeded();
    await shot(page, "tutor-assign-hand-back");
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    await page.getByText("1 worksheet given to 1 student.").waitFor();
    await page.getByText("Show who has opened it").first().click();
    await page.getByText("To be handed back: not handed in yet").first().waitFor();
    const { data: given } = await supabase.from("assignments").select("id, hand_in, allow_typed").eq("note", NOTE).single();
    assert.deepEqual([given.hand_in, given.allow_typed], [true, true]);

    // ---- The family hands it in, on a phone ----
    await signIn(family, "jasper.birch@sample.example");
    await family.getByRole("heading", { name: "Willow's worksheets" }).waitFor();
    await family.getByText("To hand in", { exact: true }).waitFor();
    await family.getByText("To hand in by", { exact: false }).count();
    await tall(family, "family-work-home");
    await family.waitForLoadState("networkidle");
    await family.getByRole("link", { name: "Hand it in: Sequences" }).click();
    await family.getByRole("heading", { name: "How to hand it in" }).waitFor();
    await family.getByText("Add a photo or type the answers first.").waitFor();
    assert.equal(await family.getByRole("button", { name: "Hand it in" }).count(), 0, "nothing to hand in yet");
    await narrow(family, "hand in");
    await tall(family, "family-work-steps");

    // A stand-in for a photographed worksheet with a child's handwriting on it.
    const drawing = await other.newPage();
    await drawing.setContent(`<body style="margin:0;background:#f3efe6"><div style="width:760px;padding:44px 52px;font:20px/2.1 Georgia,serif;color:#222"><h1 style="font-size:30px;margin:0 0 6px">Sequences</h1><p style="margin:0 0 18px;color:#555">Write the next number in each sequence.</p>${[["2, 4, 6, 8,", "10"], ["5, 10, 15, 20,", "25"], ["3, 6, 12, 24,", "48"], ["1, 4, 9, 16,", "25"], ["40, 35, 30, 25,", "20"], ["2, 3, 5, 8, 12,", "17"]].map(([q, a], i) => `<p style="margin:0">${i + 1}. &nbsp; ${q} <span style="display:inline-block;min-width:90px;border-bottom:2px solid #999;text-align:center;color:#1c2f8f;font:italic 600 28px 'Comic Sans MS','Segoe Print',cursive;transform:rotate(-1.5deg)">${a}</span></p>`).join("")}</div></body>`);
    const photo = await drawing.locator("div").first().screenshot({ type: "jpeg", quality: 82 });
    await drawing.close();

    await family.getByLabel("Choose photos of the finished work").setInputFiles([{ name: "notes.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("x") }]);
    await family.locator("[role=alert]").filter({ hasText: "notes.docx" }).waitFor();
    await family.getByLabel("Choose photos of the finished work").setInputFiles([{ name: "IMG_3310.jpg", mimeType: "image/jpeg", buffer: photo }]);
    await family.getByRole("link", { name: /Page 1/ }).waitFor();
    await family.getByText("Ready to go: 1 page.").waitFor();
    // Typing is allowed on this one. It saves on leaving the box and survives closing the page.
    await family.getByLabel("Or type the answers here").fill("6. I added one more each time: +1, +2, +3, +4, so the next is +5.");
    await family.getByRole("heading", { name: "How to hand it in" }).click();
    await family.getByText("Saved", { exact: true }).waitFor();
    await family.reload();
    assert.match(await family.getByLabel("Or type the answers here").inputValue(), /I added one more each time/);
    await family.getByText("Ready to go: 1 page and your typed answers.").waitFor();
    await tall(family, "family-work-ready");
    await family.waitForLoadState("networkidle");
    await family.getByRole("button", { name: "Hand it in" }).click();
    await family.getByRole("button", { name: "Yes, hand it in" }).click();
    await family.getByRole("heading", { name: "Handed in", exact: true }).waitFor();
    assert.equal(await family.getByRole("button", { name: /Remove page/ }).count(), 0, "nothing can be changed after handing in");
    assert.equal(await family.getByLabel("Or type the answers here").count(), 0);
    await tall(family, "family-work-handed-in");

    // ---- A second family cannot reach the work or the photo ----
    const { data: submission } = await supabase.from("work_submissions").select("id, submitted_at, work_uploads(id)").eq("assignment_id", given.id).single();
    assert.ok(submission.submitted_at, "recorded as handed in");
    const stranger = await other.newPage();
    await signIn(stranger, "hazel.oakley@sample.example");
    await stranger.waitForURL(`${BASE}/home`);
    assert.ok(!(await stranger.locator("body").innerText()).includes("Sequences"), "Hazel must not see Willow's worksheet");
    await stranger.goto(`${BASE}/home/work/${given.id}`);
    await stranger.getByText(/could not be found/i).waitFor();
    const strangerSees = await stranger.locator("body").innerText();
    for (const secret of ["Sequences", "Willow", "IMG_3310", "I added one more"]) assert.ok(!strangerSees.includes(secret), `another family must not see "${secret}" on the hand-in page`);
    assert.equal((await stranger.goto(`${BASE}/files/work/${submission.work_uploads[0].id}`)).status(), 404, "or the photo");
    await stranger.goto(`${BASE}/tutor/assignments/work/${submission.id}`);
    await stranger.waitForURL(`${BASE}/home`);
    await stranger.close();

    // ---- The tutor marks it ----
    await page.goto(`${BASE}/tutor/assignments`);
    await page.getByRole("link", { name: /To mark 1/ }).click();
    await page.getByRole("heading", { name: "Waiting for you" }).waitFor();
    await page.getByRole("link", { name: /Willow Birch.*Sequences.*1 photo and typed answers/s }).waitFor();
    await shot(page, "tutor-to-mark");
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: /Willow Birch.*Sequences/s }).click();
    await page.getByRole("heading", { name: "Willow Birch", level: 1 }).waitFor();
    await page.getByText(/handed in .* by Jasper Birch/).waitFor();
    const picture = page.getByRole("img", { name: "Willow's work, page 1" });
    assert.ok(await picture.evaluate((img) => new Promise((resolve) => { const ok = () => resolve(img.naturalWidth > 200); if (img.complete) ok(); else { img.onload = ok; img.onerror = () => resolve(false); } })), "the photo shows");
    await page.getByText("I added one more each time").waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Return to the family" }).click();
    await page.getByText("Write a comment or give a mark before returning it.").waitFor();
    await page.getByLabel("Mark", { exact: true }).fill("5");
    await page.getByRole("button", { name: "Save, do not return yet" }).click();
    await page.getByText(/fill in both boxes/).waitFor();
    await page.getByLabel("Mark", { exact: true }).fill("5");
    await page.getByLabel("Out of").fill("6");
    await page.getByLabel("Written feedback for Willow").fill("Well done, Willow. Five right, and your explanation for number 6 is exactly how to think about it.\nLook again at number 3: each number is doubled, so after 24 comes 48. You wrote that, so check how you copied it next time.");
    await page.getByRole("button", { name: "Save, do not return yet" }).click();
    await page.getByText("Saved. The family cannot see it until you return it.").waitFor();
    await shot(page, "tutor-mark-work");
    // Saved but not returned: the family still sees nothing of it.
    await family.reload();
    await family.getByRole("heading", { name: "Handed in", exact: true }).waitFor();
    assert.equal(await family.getByText("out of 6").count(), 0);
    assert.equal(await family.getByText("Well done, Willow").count(), 0);

    // The marking screen on a phone.
    await tutorPhone.addCookies(await page.context().cookies());
    const small = await tutorPhone.newPage();
    await small.goto(`${BASE}/tutor/assignments/work/${submission.id}`);
    await small.getByRole("heading", { name: "Your feedback" }).waitFor();
    assert.equal(await small.getByLabel("Out of").inputValue(), "6", "the saved draft is there");
    await small.waitForLoadState("networkidle");
    await narrow(small, "marking work");
    await tall(small, "tutor-mark-work");
    await small.close();

    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Return to the family" }).click();
    await page.getByText("Returned. The family can now see your feedback on their home screen.").waitFor();
    await page.getByRole("heading", { name: "Marked and returned" }).waitFor();
    await page.getByText(/Returned .* 5 out of 6/).waitFor();
    await page.getByText("You are up to date. Nothing is waiting to be marked.").waitFor();
    await shot(page, "tutor-work-returned");

    // ---- The family sees the mark and the comment ----
    await family.reload();
    await family.getByRole("heading", { name: "Marked by your tutor" }).waitFor();
    await family.getByText("out of 6").waitFor();
    await family.getByText("Well done, Willow. Five right").waitFor();
    await narrow(family, "feedback");
    await tall(family, "family-work-feedback");
    await family.goto(`${BASE}/home`);
    await family.getByText("5 out of 6").waitFor();
    await family.getByRole("link", { name: "See your tutor's feedback: Sequences" }).waitFor();
    await tall(family, "family-work-home-marked");

    // The student's own page shows it too.
    await page.goto(`${BASE}/tutor/assignments?show=sent`);
    await page.getByText("Show who has opened it").first().click();
    await page.getByRole("link", { name: "Returned, 5 out of 6" }).waitFor();

    // ---- Taking the feedback back, and asking for it to be done again ----
    await page.goto(`${BASE}/tutor/assignments/work/${submission.id}`);
    await page.getByText(/Returned to the family/).waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Take the feedback back" }).click();
    await page.getByRole("button", { name: "Yes, take it back" }).click();
    await page.getByRole("button", { name: "Return to the family" }).waitFor();
    await family.goto(`${BASE}/home/work/${given.id}`);
    await family.getByRole("heading", { name: "Handed in", exact: true }).waitFor();
    assert.equal(await family.getByText("out of 6").count(), 0, "taken back: hidden again");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Ask Willow to do it again" }).click();
    await page.getByRole("button", { name: "Yes, ask again" }).click();
    await page.waitForURL(/show=mark/);
    await page.getByRole("heading", { name: "Nothing handed in yet" }).waitFor();
    await family.reload();
    await family.getByRole("heading", { name: "How to hand it in" }).waitFor();
    await family.getByRole("link", { name: /Page 1/ }).waitFor();
    assert.match(await family.getByLabel("Or type the answers here").inputValue(), /I added one more each time/, "their work is kept for the second go");

    // Taking the worksheet back removes the photo from storage as well.
    const { data: upload } = await supabase.from("work_uploads").select("file_path").eq("submission_id", submission.id).single();
    await page.goto(`${BASE}/tutor/assignments?show=sent`);
    await page.getByText("Show who has opened it").first().click();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Take Sequences back from Willow Birch" }).click();
    await page.getByRole("button", { name: "Take Sequences back from Willow Birch" }).waitFor({ state: "detached" });
    const { data: left } = await supabase.storage.from("work-uploads").list(upload.file_path.split("/").slice(0, 2).join("/"));
    assert.deepEqual(left, [], "the stored photo is gone");
    assert.deepEqual(problems, []);
  } finally {
    await phone.close();
    await other.close();
    await tutorPhone.close();
    await tidy();
  }
}

/**
 * Videos as the tutor would use them: add one, play it, give it to one student, check that
 * family (and only that family) can watch it inside the portal, see it recorded, take it back.
 */
async function videoWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const tidy = async () => {
    const { data: mine } = await supabase.from("library_items").select("id, file_path").like("file_name", "e2e-%").eq("kind", "video");
    if (mine?.length) {
      await supabase.from("library_items").delete().in("id", mine.map((item) => item.id));
      await supabase.storage.from("videos").remove(mine.map((item) => item.file_path));
    }
  };
  await tidy();
  const hazelCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const loaded = (video) => video.evaluate((el) => new Promise((resolve) => (el.readyState >= 1 ? resolve(el.duration) : (el.onloadedmetadata = () => resolve(el.duration), (el.onerror = () => resolve(-1))))));
  try {
    await page.goto(`${BASE}/tutor/videos`);
    await page.waitForLoadState("networkidle");
    assert.equal(await page.getByRole("link", { name: "Videos" }).first().getAttribute("aria-current"), "page", "the Videos menu item is lit");

    // Adding: a video, and a file that is not a video. The length is read before upload.
    // This clip has sound for 8 seconds and then 4 seconds of silence.
    const clip = readFileSync("supabase/sample-files/videos/long-division-silent-ending.mp4");
    await page.getByLabel("Choose files to add").setInputFiles([
      { name: "e2e-number_bonds-to-ten.mp4", mimeType: "video/mp4", buffer: clip },
      { name: "e2e-notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") },
    ]);
    await page.getByText(/This kind of file cannot be added here. Use an MP4, MOV or WebM video/).waitFor();
    await page.getByText(/e2e-number_bonds-to-ten.mp4 · 12 s/).waitFor();
    await page.getByText(/The last [34] s are silent, so the video will stop when the sound ends\./).waitFor();
    await page.getByLabel("Title for e2e-number_bonds-to-ten.mp4").fill("Number bonds to ten");
    await page.getByLabel("Folder", { exact: true }).fill("Maths");
    await page.getByLabel("Topic (optional)").fill("Number bonds");
    await shot(page, "tutor-videos-adding");
    await page.getByRole("button", { name: "Add 1 video to the library" }).click();
    await page.getByText("1 video added to the library.").waitFor();
    await page.getByText("Number bonds to ten").waitFor();
    const { data: stored } = await supabase.from("library_items").select("id, kind, file_path, size_bytes, mime_type, duration_seconds, silence_from_seconds, trim_silence").eq("title", "Number bonds to ten").single();
    assert.equal(stored.kind, "video");
    assert.equal(stored.size_bytes, clip.length);
    assert.equal(stored.mime_type, "video/mp4");
    assert.equal(stored.duration_seconds, 12);
    assert.ok(stored.silence_from_seconds > 8 && stored.silence_from_seconds < 9.2, `the sound ends just after 8 s (found ${stored.silence_from_seconds})`);
    assert.equal(stored.trim_silence, true);
    await page.getByText(/Number bonds · [89] s · .* · silence trimmed/).waitFor();
    assert.ok(stored.file_path.startsWith("videos/"));
    // It is not mixed into the worksheets.
    const { data: docs } = await supabase.from("library_items").select("id").eq("kind", "document");
    assert.equal(docs.length, 6);
    await shot(page, "tutor-videos");

    // The tutor can play it in the library.
    await page.getByRole("button", { name: "Play Number bonds to ten" }).click();
    const own = page.locator("dialog video");
    assert.ok((await loaded(own)) > 11, "the video loads in the tutor's player");
    await page.getByText(/^0:0\d \/ 0:08$/).waitFor(); // the length shown is the trimmed length
    await page.getByText(/Stops when the sound ends/).waitFor();
    await page.waitForTimeout(600);
    await shot(page, "tutor-video-player");
    await page.getByRole("button", { name: "Close" }).click();

    // Give it to one student, from the Videos section.
    await page.getByRole("link", { name: "Give Number bonds to ten to students" }).click();
    await page.waitForURL(/\/tutor\/videos\/assign/);
    await page.getByText("1 video", { exact: true }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByLabel("Note for the family (optional)").fill("Watch this before Saturday's lesson.");
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    await page.waitForURL(/\/tutor\/videos\?show=sent/);
    await page.getByText("1 video given to 1 student.").waitFor();

    // Rowan's parent sees it, marked New, and watches it inside the portal.
    const hazel = await hazelCtx.newPage();
    await signIn(hazel, "hazel.oakley@sample.example");
    await hazel.waitForURL(`${BASE}/home`);
    await hazel.getByRole("heading", { name: "Rowan's videos" }).waitFor();
    await hazel.getByText("Watch this before Saturday's lesson.").waitFor();
    assert.ok((await hazel.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, "videos fit a phone screen");
    {
      const before = hazel.viewportSize();
      const height = await hazel.evaluate(() => document.documentElement.scrollHeight);
      await hazel.setViewportSize({ width: before.width, height });
      await hazel.screenshot({ path: "tests/screens/phone-parent-home-videos.png" });
      await hazel.setViewportSize(before);
    }
    await hazel.getByRole("link", { name: "Watch Number bonds to ten" }).click();
    await hazel.getByRole("heading", { name: "Number bonds to ten", level: 1 }).waitFor();
    const player = hazel.locator("video");
    assert.ok((await loaded(player)) > 11, "the video loads in the family's player");
    assert.equal(await player.getAttribute("controlslist"), "nodownload noremoteplayback");
    assert.equal(await player.evaluate((el) => el.controls), false, "the browser's own controls (and their download option) are not used");
    // The viewer's name is on the picture.
    assert.match(await hazel.locator("[data-watermark]").innerText(), /^Hazel Oakley · \d+ Dec$/);
    await player.evaluate((el) => { el.muted = true; });
    await hazel.getByRole("button", { name: "Play Number bonds to ten" }).click();
    await hazel.waitForFunction(() => document.querySelector("video").currentTime > 0.5);
    await hazel.screenshot({ path: "tests/screens/phone-parent-watch.png" });
    // It stops where the sound ends, not at the end of the file.
    await player.evaluate((el) => { el.currentTime = 7.6; });
    await hazel.getByRole("button", { name: "Watch Number bonds to ten again" }).waitFor();
    const stoppedAt = await player.evaluate((el) => el.currentTime);
    assert.ok(stoppedAt > 8 && stoppedAt < 9.6, `playback stops when the sound ends (stopped at ${stoppedAt})`);
    assert.equal(await player.evaluate((el) => el.paused), true);
    // The right-click menu is switched off on the player.
    assert.equal(await player.evaluate((el) => !el.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))), true, "right-click is blocked");
    assert.ok((await hazel.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, "the player fits a phone screen");
    const address = new URL(await player.getAttribute("src"), BASE).toString();
    // Asking for a download is ignored for videos.
    const asDownload = await hazelCtx.request.get(`${address}?download=1`);
    assert.equal(asDownload.status(), 200);
    assert.ok(!/attachment/.test(asDownload.headers()["content-disposition"] ?? ""), "a video is never handed over as a download");
    // The video comes from the portal's own address, piece by piece, with no link to storage to pass on.
    const piece = await hazelCtx.request.get(address, { headers: { range: "bytes=0-999" }, maxRedirects: 0 });
    assert.equal(piece.status(), 206);
    assert.match(piece.headers()["content-range"], /^bytes 0-999\//);
    assert.equal(piece.headers()["cache-control"], "private, no-store");
    assert.ok(!piece.headers().location, "no redirect to a storage link");
    {
      const ctx = await browser.newContext();
      const anon = await ctx.request.get(address, { maxRedirects: 0 });
      assert.equal(anon.status(), 307, "not signed in: sent to sign in");
      await ctx.close();
    }

    // Another family cannot play it or open its page, even with the exact address.
    {
      const ctx = await browser.newContext();
      const other = await ctx.newPage();
      await signIn(other, "jasper.birch@sample.example");
      await other.waitForURL(`${BASE}/home`);
      assert.equal((await ctx.request.get(address)).status(), 404, "another family must not play it");
      await other.goto(hazel.url());
      await other.waitForLoadState("networkidle");
      assert.equal(await other.locator("video").count(), 0, "nor open its page");
      assert.ok(!(await other.locator("body").innerText()).includes("Number bonds"), "the page tells them nothing about it");
      await other.goto(`${BASE}/home`);
      assert.ok(!(await other.locator("body").innerText()).includes("Number bonds"), "nor see it listed");
      await ctx.close();
    }

    // The tutor sees it as watched, here, on the student's page and in the video's own record.
    await page.reload();
    await page.getByText("All watched").first().waitFor();
    await page.getByText("Show who has watched it").first().click();
    await page.getByText(/Watched by Hazel Oakley, /).first().waitFor();
    await shot(page, "tutor-videos-sent");
    const { data: rowan } = await supabase.from("students").select("id").eq("full_name", "Rowan Oakley").single();
    await page.goto(`${BASE}/tutor/students/${rowan.id}`);
    await page.getByRole("heading", { name: "Videos given to Rowan" }).waitFor();
    await page.getByText("2 given, 1 watched").waitFor();
    await shot(page, "tutor-student-videos");
    await page.goto(`${BASE}/tutor/videos/item/${stored.id}`);
    await page.getByRole("heading", { name: "Number bonds to ten", level: 1 }).waitFor();
    await page.getByText(/Watched by Hazel Oakley, /).waitFor();

    // Taking it back stops it playing at once. Removing the video removes the stored file.
    await page.goto(`${BASE}/tutor/videos?show=sent`);
    await page.getByText("Show who has watched it").first().click();
    await page.getByRole("button", { name: "Take Number bonds to ten back from Rowan Oakley" }).click();
    await page.getByRole("button", { name: "Take Number bonds to ten back from Rowan Oakley" }).waitFor({ state: "detached" });
    assert.equal((await hazelCtx.request.get(address)).status(), 404, "taken back means it no longer plays");
    await page.goto(`${BASE}/tutor/videos`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Edit Number bonds to ten" }).click();
    await page.getByRole("heading", { name: "Edit video" }).waitFor();
    await page.getByRole("button", { name: "Remove from the library" }).click();
    await page.getByRole("button", { name: "Yes, remove it" }).click();
    await page.getByText("Number bonds to ten").waitFor({ state: "detached" });
    const { data: left } = await supabase.storage.from("videos").list(stored.file_path.split("/").slice(0, 2).join("/"));
    assert.deepEqual(left, [], "the stored video is gone");
  } finally {
    await hazelCtx.close();
    await tidy();
  }
}

/**
 * Mock tests as the tutor would write them: a new test with each kind of question, the checks
 * before it can be given out, preview, give to students, copy and delete.
 */
async function testWalkthrough(page, shot) {
  const supabase = await asTutor();
  // The new test starts life as "Untitled test", so it is also removed by id: a run that stops
  // before the title is typed must not leave a blank test behind in the list.
  let testId = null;
  const tidy = async () => {
    await supabase.from("mock_tests").delete().like("title", "English mock test%");
    if (testId) await supabase.from("mock_tests").delete().eq("id", testId);
  };
  await tidy();
  try {
    await page.goto(`${BASE}/tutor/mock-tests`);
    await page.getByRole("heading", { name: "Verbal reasoning practice" }).waitFor();
    await page.getByText("Draft", { exact: true }).first().waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Write a new test" }).click();
    await page.waitForURL(/\/tutor\/mock-tests\/[0-9a-f-]{36}$/);
    await page.waitForLoadState("networkidle");
    testId = page.url().split("/").pop();
    assert.equal(await page.getByRole("link", { name: "Mock tests" }).first().getAttribute("aria-current"), "page");

    await page.getByLabel("Title", { exact: true }).fill("English mock test A");
    await page.getByLabel("Time allowed (minutes)").fill("25");
    await page.getByLabel("Instructions for the student (optional)").fill("Read each question carefully.");

    // A multiple choice question. Until a correct choice is ticked, the test cannot be marked ready.
    await page.getByRole("button", { name: "Multiple choice" }).click();
    await page.getByLabel("The question").fill("Which word is a noun?");
    for (const [letter, text] of [["A", "quickly"], ["B", "river"], ["C", "bright"], ["D", "sing"]]) await page.getByLabel(`Question 1, choice ${letter}`).fill(text);
    await page.getByText("Question 1: tick which choice is correct.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Save and mark as ready" }).isDisabled(), true);
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.getByText("Saved as a draft.").waitFor();
    await page.getByLabel("Choice B is correct").check();
    await page.getByLabel("Marks for question 1").fill("2");

    // A short answer question and a written one.
    await page.getByRole("button", { name: "Short answer" }).click();
    await page.getByLabel("The question").nth(1).fill("Write the plural of 'child'.");
    await page.getByText("Question 2 needs at least one accepted answer.").waitFor();
    await page.getByLabel("Answers you accept, one on each line").fill("children\nChildren ");
    await page.getByRole("button", { name: "Written answer" }).click();
    await page.getByLabel("The question").nth(2).fill("Describe the lighthouse keeper in two sentences.");
    await page.getByLabel("Marks for question 3").fill("4");
    await page.getByLabel("Marking notes").fill("2 marks for each accurate detail from the passage.");
    await page.getByText("3 questions · 7 marks · 25 min").waitFor();

    // Reorder: the written question moves up, then back.
    await page.getByRole("button", { name: "Move question 3 up" }).click();
    assert.equal(await page.getByLabel("The question").nth(1).inputValue(), "Describe the lighthouse keeper in two sentences.");
    await page.getByRole("button", { name: "Move question 2 down" }).click();
    assert.equal(await page.getByLabel("The question").nth(2).inputValue(), "Describe the lighthouse keeper in two sentences.");

    await page.getByRole("button", { name: "Save and mark as ready" }).click();
    await page.getByText("Saved. This test is ready to give out.").waitFor();
    const { data: saved } = await supabase.from("mock_tests").select("title, minutes, status, test_questions(position, kind, prompt, options, marks, test_answer_keys(correct_option, accepted, mark_scheme))").eq("id", testId).single();
    assert.equal(saved.status, "ready");
    assert.equal(saved.minutes, 25);
    const byPosition = saved.test_questions.sort((a, b) => a.position - b.position);
    assert.deepEqual(byPosition.map((q) => [q.kind, q.marks]), [["choice", 2], ["short", 1], ["written", 4]]);
    const key = (q) => (Array.isArray(q.test_answer_keys) ? q.test_answer_keys[0] : q.test_answer_keys);
    assert.equal(key(byPosition[0]).correct_option, 1);
    assert.deepEqual(key(byPosition[1]).accepted, ["children", "Children"]);
    assert.equal(key(byPosition[2]).mark_scheme, "2 marks for each accurate detail from the passage.");

    // Changing a ready test so that it is incomplete is refused, with the reason.
    await page.getByLabel("Question 1, choice A").fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("This test is not ready to give out yet.").waitFor();
    await page.getByLabel("Question 1, choice A").fill("quickly");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Saved. This test is ready to give out.").waitFor();

    // Preview: the student's view shows no answers; the tutor's view does.
    await page.getByRole("link", { name: "Preview" }).click();
    await page.getByRole("heading", { name: "English mock test A", level: 1 }).waitFor();
    await page.getByText("25:00").waitFor();
    const studentView = await page.locator("article").innerText();
    assert.ok(!studentView.includes("Accepted:") && !studentView.includes("accurate detail"), "the student view shows no answers");
    await page.getByRole("link", { name: "With answers" }).click();
    await page.getByText("Accepted: children or Children").waitFor();
    await page.getByText(/Marking notes: 2 marks for each accurate detail/).waitFor();
    await page.getByLabel("Correct answer").waitFor();

    // Give it to one student, then to two: the one who has it is left alone.
    await page.goto(`${BASE}/tutor/mock-tests/${testId}/assign`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Give to students" }).click();
    await page.locator("form [role=alert]").waitFor();
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByLabel("Note for the family (optional)").fill("Sit this on Saturday morning.");
    await shot(page, "tutor-test-assign");
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    await page.getByText("Given to 1 student.").waitFor();
    await page.getByText("Not started").waitFor();
    await page.goto(`${BASE}/tutor/mock-tests/${testId}/assign`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel(/Rowan Oakley/).check();
    await page.getByLabel(/Ash Birch/).check();
    await page.getByText(/Rowan Oakley already has this test/).waitFor();
    await page.getByRole("button", { name: "Give to 1 student" }).click();
    await page.getByText("Given to 1 student. 1 already had it and was left as is.").waitFor();
    const { data: given } = await supabase.from("test_assignments").select("id").eq("test_id", testId);
    assert.equal(given.length, 2);
    await page.getByRole("button", { name: "Take the test back from Ash Birch" }).click();
    await page.getByRole("button", { name: "Take the test back from Ash Birch" }).waitFor({ state: "detached" });

    // The family it was given to can see it exists, but not a single question or answer.
    const hazel = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
    await hazel.auth.signInWithPassword({ email: "hazel.oakley@sample.example", password: env.DEMO_PASSWORD });
    assert.deepEqual((await hazel.from("mock_tests").select("title")).data, [{ title: "English mock test A" }]);
    assert.deepEqual((await hazel.from("test_questions").select("id")).data, []);
    assert.deepEqual((await hazel.from("test_answer_keys").select("question_id")).data, []);

    // A copy is a separate draft. Deleting the original leaves the copy.
    await page.goto(`${BASE}/tutor/mock-tests`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Make a copy of English mock test A" }).click();
    await page.waitForURL((url) => /\/tutor\/mock-tests\/[0-9a-f-]{36}$/.test(url.pathname) && !url.pathname.endsWith(testId));
    await page.waitForLoadState("networkidle");
    assert.equal(await page.getByLabel("Title", { exact: true }).inputValue(), "English mock test A (copy)");
    await page.getByText("Draft. Not visible to anyone else.").waitFor();
    await page.getByRole("heading", { name: "Question 3" }).waitFor();
    await page.goto(`${BASE}/tutor/mock-tests/${testId}`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Delete this test" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await page.waitForURL(`${BASE}/tutor/mock-tests`);
    await page.getByRole("heading", { name: "English mock test A (copy)" }).waitFor();
    await shot(page, "tutor-tests");
    const { data: remaining } = await supabase.from("mock_tests").select("title, test_questions(id)").like("title", "English mock test%");
    assert.deepEqual(remaining.map((t) => [t.title, t.test_questions.length]), [["English mock test A (copy)", 3]]);
    assert.deepEqual((await hazel.from("mock_tests").select("title")).data, [], "a deleted test is gone for the family too");
  } finally {
    await tidy();
  }
}

/**
 * Sitting a mock test, start to finish. On paper first: the parent starts it, prints the paper
 * and the answer sheet, uploads a photo of the sheet and hands it in; the tutor marks it from
 * the photo and releases the result; the family sees the score and the answers. Then the same
 * test on screen for a second child, once the tutor allows it, with paper still on offer.
 */
async function sittingWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const { data: test } = await supabase.from("mock_tests").select("id, test_assignments(id, students(full_name))").eq("title", "Maths mock test 1").single();
  const assignment = (name) => test.test_assignments.find((a) => a.students.full_name === name).id;
  const tidy = async () => {
    const { data: attempts } = await supabase.from("test_attempts").select("id, test_uploads(file_path)").eq("test_id", test.id);
    const paths = (attempts ?? []).flatMap((a) => a.test_uploads.map((u) => u.file_path));
    if (attempts?.length) await supabase.from("test_attempts").delete().in("id", attempts.map((a) => a.id));
    if (paths.length) await supabase.storage.from("test-uploads").remove(paths);
    await supabase.from("mock_tests").update({ allow_on_screen: false }).eq("id", test.id);
  };
  await tidy();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const wide = await browser.newContext({ viewport: { width: 900, height: 1100 }, locale: "en-GB" });
  const family = await phone.newPage();
  const problems = [];
  family.on("pageerror", (e) => problems.push(e.message));
  const fshot = async (name) => {
    const height = await family.evaluate(() => document.documentElement.scrollHeight);
    await family.setViewportSize({ width: 390, height: Math.max(844, height) });
    await family.screenshot({ path: `tests/screens/phone-${name}.png` });
    await family.setViewportSize({ width: 390, height: 844 });
  };
  try {
    // ---- On paper ----
    await signIn(family, "jasper.birch@sample.example");
    await family.getByRole("heading", { name: "Willow's mock tests" }).waitFor();
    await family.getByText("To do", { exact: true }).first().waitFor();
    await fshot("family-tests-home");
    await family.goto(`${BASE}/home/tests/${assignment("Willow Birch")}`);
    await family.getByRole("heading", { name: "Before you start" }).waitFor();
    await family.getByRole("button", { name: /Start on paper/ }).waitFor();
    assert.equal(await family.getByRole("button", { name: /Start on screen/ }).count(), 0, "paper is the only way unless the tutor allows on screen");
    assert.equal(await family.getByText("What is 7 x 8?").count(), 0, "no questions before starting");
    await fshot("family-test-start");
    await family.waitForLoadState("networkidle");
    await family.getByRole("button", { name: /Start on paper/ }).click();
    await family.getByRole("heading", { name: "Sitting it on paper" }).waitFor();
    await family.getByText("Add at least one photo of the answer sheet first.").waitFor();
    await fshot("family-test-paper-steps");

    // The printable pages. The test paper has the questions and never the answers.
    const print = await wide.newPage();
    const cookies = await phone.cookies();
    await wide.addCookies(cookies);
    await print.goto(`${BASE}/home/tests/${assignment("Willow Birch")}/paper`);
    await print.getByText("What is 7 x 8?").waitFor();
    assert.equal(await print.getByText("Double and add 1 each time.").count(), 0, "no answers on the paper");
    await print.screenshot({ path: "tests/screens/print-test-paper.png", fullPage: true });
    await print.goto(`${BASE}/home/tests/${assignment("Willow Birch")}/answer-sheet`);
    await print.getByRole("heading", { name: "Maths mock test 1" }).waitFor();
    assert.equal(await print.locator("[data-answer-box]").count(), 6, "one box for each question");
    await print.screenshot({ path: "tests/screens/print-answer-sheet.png", fullPage: true });
    // A stand-in for the child's handwriting, so the photo the tutor marks from looks like one.
    await print.evaluate(() => {
      const written = ["B", "D", "27", "45", "C", "0.5 is the same as 0.50, and 50 hundredths\nis more than 45 hundredths, so 0.5 is bigger."];
      document.querySelectorAll("[data-answer-box]").forEach((box, index) => {
        box.style.cssText += ";display:flex;align-items:center;padding:6px 18px;white-space:pre-line;color:#1c2f8f;font:italic 600 26px 'Comic Sans MS','Segoe Print',cursive;transform:rotate(-0.4deg)";
        if (index === 5) box.style.cssText += ";align-items:flex-start;font-size:21px;line-height:1.5";
        box.textContent = written[index];
      });
    });
    const sheetPhoto = await print.locator("article.sheet").screenshot({ type: "jpeg", quality: 82 });
    await print.close();

    // Upload the photo and hand in. A file that is not a picture is refused with a plain reason.
    await family.getByLabel("Choose photos of the answer sheet").setInputFiles([{ name: "notes.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", buffer: Buffer.from("x") }]);
    await family.locator("[role=alert]").filter({ hasText: "notes.docx" }).waitFor();
    await family.getByLabel("Choose photos of the answer sheet").setInputFiles([{ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: sheetPhoto }]);
    await family.getByRole("link", { name: /Page 1/ }).waitFor();
    await family.getByRole("button", { name: "Hand in 1 page" }).waitFor();
    await fshot("family-test-photo-added");
    await family.getByRole("button", { name: "Hand in 1 page" }).click();
    await family.getByRole("button", { name: "Yes, hand it in" }).click();
    await family.getByRole("heading", { name: "Handed in" }).waitFor();
    assert.equal(await family.getByRole("button", { name: /Remove page/ }).count(), 0, "nothing can be changed after handing in");
    await fshot("family-test-handed-in");

    // ---- The tutor marks it from the photo ----
    await page.goto(`${BASE}/tutor/mock-tests`);
    await page.getByText("1 handed in, to mark").waitFor();
    await shot(page, "tutor-tests-to-mark");
    await page.goto(`${BASE}/tutor/mock-tests/${test.id}`);
    await page.getByRole("link", { name: "Mark Willow Birch's test" }).click();
    await page.waitForURL(/\/tutor\/mock-tests\/attempt\//);
    await page.getByRole("heading", { name: "Willow Birch" }).waitFor();
    await page.getByRole("img", { name: "Answer sheet, page 1" }).waitFor();
    assert.ok(await page.getByRole("img", { name: "Answer sheet, page 1" }).evaluate((img) => new Promise((resolve) => { const ok = () => resolve(img.naturalWidth > 200); if (img.complete) ok(); else { img.onload = ok; img.onerror = () => resolve(false); } })), "the photo shows");
    await page.waitForLoadState("networkidle");
    const release = page.getByRole("button", { name: "Release the result" });
    assert.ok(await release.isDisabled(), "every question must be marked first");
    const give = (question, marks) => page.getByRole("radiogroup", { name: new RegExp(`^Mark for question ${question},`) }).getByRole("radio", { name: String(marks), exact: true }).click();
    await give(1, 1); await give(2, 1); await give(3, 2); await give(4, 0); await give(5, 2); await give(6, 2);
    await page.getByLabel("Note for question 4").fill("So close. Double and add 1: 23 doubled is 46, plus 1 is 47.");
    await page.getByLabel("Overall comment for the family (optional)").fill("A strong paper, Willow. Fractions and time are secure. We will look at sequences again on Saturday.");
    await page.getByText("8 out of 11").waitFor();
    await page.getByText("6 of 6 marked").waitFor();
    await shot(page, "tutor-marking");
    // Saved but not released: the family still sees nothing.
    await page.getByRole("button", { name: "Save, do not release" }).click();
    await page.getByText("Marks saved. The family cannot see them yet.").waitFor();
    await family.reload();
    await family.getByRole("heading", { name: "Handed in" }).waitFor();
    assert.equal(await family.getByText("out of 11").count(), 0);
    await release.click();
    await page.getByText("Result released. The family can see it now.").waitFor();
    await page.goto(`${BASE}/tutor/mock-tests/${test.id}`);
    await page.getByRole("link", { name: "See Willow Birch's marked test" }).waitFor();
    await shot(page, "tutor-test-given-marked");

    // ---- The family sees the result ----
    await family.reload();
    await family.getByRole("heading", { name: "Willow's result" }).waitFor();
    await family.getByText("A strong paper, Willow.").waitFor();
    await family.getByText("Correct answer: 47").waitFor();
    await family.getByText("So close. Double and add 1").waitFor();
    await fshot("family-test-result");
    await family.goto(`${BASE}/home`);
    await family.getByText("8 out of 11").waitFor();

    // ---- On screen, once the tutor allows it. Paper is still offered. ----
    await page.goto(`${BASE}/tutor/mock-tests/${test.id}`);
    await page.waitForLoadState("networkidle");
    await page.getByLabel(/Also allow sitting on screen/).check();
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByRole("button", { name: "Save changes" }).and(page.locator(":disabled")).waitFor();
    await page.locator("fieldset", { hasText: "How students sit it" }).scrollIntoViewIfNeeded();
    await shot(page, "tutor-test-on-screen-option");
    await family.goto(`${BASE}/home/tests/${assignment("Ash Birch")}`);
    await family.getByRole("button", { name: /Start on paper/ }).waitFor();
    await family.getByRole("button", { name: /Start on screen instead/ }).waitFor();
    await fshot("family-test-choice");
    await family.waitForLoadState("networkidle");
    await family.getByRole("button", { name: /Start on screen instead/ }).click();
    await family.getByRole("timer").waitFor();
    await family.waitForLoadState("networkidle");
    assert.match(await family.getByRole("timer").innerText(), /(29:\d\d|30:00)/, "the clock runs from the full time");
    await family.getByRole("radiogroup").nth(0).getByText("56").click();
    await family.getByRole("radiogroup").nth(1).getByText("5/8").click();
    await family.locator("input.field").nth(0).fill(" 27 ");
    await family.locator("input.field").nth(1).fill("47");
    await family.getByText("4 of 6 answered").waitFor();
    await family.getByText("All answers saved").waitFor();
    // Closing the page loses nothing: the answers and the clock are on the server.
    await family.reload();
    await family.getByText("4 of 6 answered").waitFor();
    await family.waitForLoadState("networkidle");
    await fshot("family-test-on-screen");
    await family.getByRole("button", { name: "Hand in", exact: true }).click();
    await family.getByText("2 questions have no answer.").waitFor();
    await family.getByRole("button", { name: "Yes, hand it in" }).click();
    await family.getByRole("heading", { name: "Handed in" }).waitFor();

    await page.goto(`${BASE}/tutor/mock-tests/${test.id}`);
    await page.getByRole("link", { name: "Mark Ash Birch's test" }).click();
    await page.getByRole("heading", { name: "Ash Birch" }).waitFor();
    await page.getByText("Their answer: B. 56").waitFor();
    assert.equal(await page.getByText("Marked automatically", { exact: true }).count(), 5, "choice and short answers are marked on handing in");
    await page.getByText("5 out of 11").waitFor();
    await page.getByText("5 of 6 marked").waitFor();
    await shot(page, "tutor-marking-on-screen");
    await page.waitForLoadState("networkidle");

    // Letting a student sit it again clears the sitting.
    await page.getByRole("button", { name: "Let this student sit it again" }).click();
    await page.getByRole("button", { name: "Yes, start afresh" }).click();
    await page.waitForURL(new RegExp(`/tutor/mock-tests/${test.id}`));
    await family.reload();
    await family.getByRole("heading", { name: "Before you start" }).waitFor();
    assert.deepEqual(problems, []);
  } finally {
    await phone.close();
    await wide.close();
    await tidy();
  }
}

/**
 * Invoices as the tutor would use them: prepare a month from the schedule in one press, check
 * the sums, adjust a draft by hand, send it, and see that only that family's parents can open
 * it (on screen and as a PDF). Then paid, reopened, a price change from a date, and send all.
 */
async function invoiceWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const MONTH = "2027-01";
  const { data: before } = await supabase.from("business_details").select("*").single();
  const tidy = async () => {
    const { data: rows } = await supabase.from("invoices").select("id").eq("month", `${MONTH}-01`);
    if (rows?.length) {
      await supabase.from("invoices").update({ status: "draft" }).in("id", rows.map((row) => row.id));
      await supabase.from("invoices").delete().in("id", rows.map((row) => row.id));
    }
    await supabase.from("lesson_prices").delete().eq("from_day", "2027-01-15");
    await supabase.from("business_details").update({ payment_note: before.payment_note }).eq("id", true);
  };
  await tidy();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const other = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  const family = await phone.newPage();
  const problems = [];
  family.on("pageerror", (e) => problems.push(e.message));
  const tall = async (target, name) => {
    const height = await target.evaluate(() => document.documentElement.scrollHeight);
    await target.setViewportSize({ width: 390, height: Math.max(844, height) });
    await target.screenshot({ path: `tests/screens/phone-${name}.png` });
    await target.setViewportSize({ width: 390, height: 844 });
  };
  try {
    // ---- One press prepares the month from the schedule ----
    await page.goto(`${BASE}/tutor/invoices?month=${MONTH}`);
    await page.getByRole("heading", { name: "January 2027" }).waitFor();
    await page.getByText("3 students have lessons and no invoice yet").waitFor();
    await page.getByText(/1 lesson is still marked with a question mark in the schedule \(Willow Birch\)/).waitFor();
    await shot(page, "tutor-invoices-before");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Prepare invoices for January 2027" }).click();
    await page.getByText("3 invoices prepared. Families cannot see a draft until you send it.").waitFor();
    // Rowan: 4 lessons. Willow: 3 going ahead, 1 not confirmed (left off). Ash: 3, and 1 crossed out (never charged).
    const row = (name) => page.getByRole("link", { name: new RegExp(`^${name}`) });
    assert.match(await row("Rowan Oakley").innerText(), /202701-0\d · 4 lines[\s\S]*Draft[\s\S]*£140\.00/);
    assert.match(await row("Willow Birch").innerText(), /3 lines[\s\S]*£105\.00/);
    assert.match(await row("Ash Birch").innerText(), /3 lines[\s\S]*£105\.00/);
    await page.getByText("£350.00 in all").waitFor();
    await shot(page, "tutor-invoices-prepared");
    // Pressing again makes no duplicates.
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Bring drafts up to date with the schedule" }).click();
    await page.getByText("3 drafts brought up to date.", { exact: false }).waitFor();
    assert.equal((await supabase.from("invoices").select("id").eq("month", `${MONTH}-01`)).data.length, 3);

    // ---- One draft: her layout, then adjusted by hand ----
    await page.waitForLoadState("networkidle");
    await row("Rowan Oakley").click();
    await page.getByRole("heading", { name: /Rowan Oakley/, level: 1 }).waitFor();
    const sheet = page.getByRole("article", { name: /^Invoice / });
    for (const expected of ["Sample Tuition", "INVOICE", "Parents of Rowan Oakley", "hazel.oakley@sample.example", "Sort code", "00-00-00", "11 Plus 04/01/2027", "11 Plus 25/01/2027", "Thank you!", "Tax rate"]) await sheet.getByText(expected, { exact: false }).first().waitFor();
    assert.match(await sheet.innerText(), /Total\s+£140\.00/);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("New line").fill("Mock test paper");
    await page.getByLabel("Price (£)").last().fill("twelve");
    await page.getByRole("button", { name: "Add the line" }).click();
    await page.getByText(/The price should be an amount in pounds/).waitFor();
    assert.equal(await page.getByLabel("New line").inputValue(), "Mock test paper", "what she typed stays after a mistake");
    await page.getByLabel("Price (£)").last().fill("12.50");
    await page.getByRole("button", { name: "Add the line" }).click();
    await sheet.getByText("Mock test paper").waitFor();
    assert.match(await sheet.innerText(), /Total\s+£152\.50/);
    await page.getByLabel("New line").fill("Sibling discount");
    await page.getByLabel("Price (£)").last().fill("-5");
    await page.getByRole("button", { name: "Add the line" }).click();
    await sheet.getByText("-£5.00").first().waitFor();
    assert.match(await sheet.innerText(), /Total\s+£147\.50/);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /Remove line 6: Sibling discount/ }).click();
    await sheet.getByText("Sibling discount").waitFor({ state: "detached" });
    await page.getByLabel("Invoice number").fill("2027-001");
    await page.getByRole("button", { name: "Save number and date" }).click();
    await sheet.getByText("2027-001").waitFor();
    await page.waitForLoadState("networkidle");
    await shot(page, "tutor-invoice-draft");
    const { data: rowanInvoice } = await supabase.from("invoices").select("id").eq("number", "2027-001").single();

    // The PDF is a real PDF with the same figures.
    const pdf = await page.request.get(`${BASE}/invoices/${rowanInvoice.id}/pdf`);
    assert.equal(pdf.status(), 200);
    assert.equal(pdf.headers()["content-type"], "application/pdf");
    const bytes = await pdf.body();
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
    mkdirSync("tests/screens", { recursive: true });
    writeFileSync("tests/screens/invoice-sample.pdf", bytes);

    // ---- A draft is invisible to the family. Sent, only that family's parents see it. ----
    await signIn(family, "hazel.oakley@sample.example");
    await family.waitForURL(`${BASE}/home`);
    await family.getByRole("heading", { name: "Rowan Oakley" }).waitFor();
    assert.equal(await family.getByText("Invoices for Rowan's lessons").count(), 0, "a draft is not shown to the family");
    assert.equal((await family.request.get(`${BASE}/invoices/${rowanInvoice.id}/pdf`)).status(), 404, "nor can its PDF be fetched");
    await page.getByRole("button", { name: "Send to the family" }).click();
    await page.getByRole("heading", { name: "Sent: Rowan's family can see it" }).waitFor();
    assert.equal(await page.getByRole("heading", { name: "Change this draft" }).count(), 0, "a sent invoice cannot be edited");
    await shot(page, "tutor-invoice-sent");
    await family.reload();
    await family.getByRole("heading", { name: "Invoices for Rowan's lessons" }).waitFor();
    await family.getByRole("link", { name: "Open the invoice for January 2027, £152.50, to pay" }).waitFor();
    await tall(family, "family-home-invoice");
    await family.waitForLoadState("networkidle");
    await family.getByRole("link", { name: /Open the invoice for January 2027/ }).click();
    await family.getByRole("heading", { name: /January 2027/, level: 1 }).waitFor();
    await family.getByText("Mock test paper").waitFor();
    assert.ok((await family.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, "the invoice fits a phone");
    await tall(family, "family-invoice");
    const familyPdf = await family.request.get(`${BASE}/invoices/${rowanInvoice.id}/pdf?download=1`);
    assert.equal(familyPdf.status(), 200);
    assert.match(familyPdf.headers()["content-disposition"], /^attachment; filename="Invoice 2027-001\.pdf"$/);

    const stranger = await other.newPage();
    await signIn(stranger, "jasper.birch@sample.example");
    await stranger.waitForURL(`${BASE}/home`);
    assert.equal(await stranger.getByText(/Invoices for/).count(), 0, "Jasper has no invoices yet and must not see Rowan's");
    assert.equal((await stranger.request.get(`${BASE}/invoices/${rowanInvoice.id}/pdf`)).status(), 404, "another family cannot fetch the PDF");
    await stranger.goto(`${BASE}/home/invoices/${rowanInvoice.id}`);
    await stranger.getByText(/could not be found/i).waitFor();
    assert.ok(!(await stranger.locator("body").innerText()).includes("Rowan"));
    await stranger.goto(`${BASE}/tutor/invoices/${rowanInvoice.id}`);
    await stranger.waitForURL(`${BASE}/home`);
    await stranger.getByRole("button", { name: "Sign out" }).first().click();
    await stranger.waitForURL(`${BASE}/login`);
    // The child's own login is not shown invoices at all.
    await signIn(stranger, "Rowan.Oakley");
    await stranger.waitForURL(`${BASE}/home`);
    await stranger.getByRole("heading", { name: "Hello, Rowan" }).waitFor();
    assert.equal(await stranger.getByText(/Invoices for/).count(), 0);
    assert.equal((await stranger.request.get(`${BASE}/invoices/${rowanInvoice.id}/pdf`)).status(), 404, "a child cannot fetch the PDF either");
    await stranger.close();

    // ---- Paid, then reopened ----
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Mark as paid" }).click();
    await page.getByRole("heading", { name: "Paid", exact: true }).waitFor();
    await family.reload();
    await family.getByText(/^Paid, /).waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Reopen to change it" }).click();
    await page.getByRole("button", { name: "Yes, reopen" }).click();
    await page.getByRole("heading", { name: "Change this draft" }).waitFor();
    await family.goto(`${BASE}/home`);
    await family.getByRole("heading", { name: "Rowan Oakley" }).waitFor();
    assert.equal(await family.getByText("Invoices for Rowan's lessons").count(), 0, "reopened: hidden from the family again");

    // ---- Settings: her details, and a price that changes from a date ----
    await page.goto(`${BASE}/tutor/settings`);
    await page.getByRole("heading", { name: "On your invoices" }).waitFor();
    await page.getByText("£35.00").first().waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("A line about paying (optional)").fill("Please pay within 5 days. Thank you.");
    await page.getByRole("button", { name: "Save details" }).click();
    await page.getByText(/^Saved\. New invoices/).waitFor();
    await page.getByLabel("New price (£)").fill("40");
    await page.getByLabel("Starts on").fill("2027-01-15");
    await page.getByRole("button", { name: "Add this price" }).click();
    await page.getByText("Saved. Lessons from that date will be charged at the new price.").waitFor();
    await page.getByText(/from Friday 15 January 2027 · not started yet/).waitFor();
    await shot(page, "tutor-settings-details");
    // Drafts brought up to date use the new price from its date only. Lines added by hand are kept.
    await page.goto(`${BASE}/tutor/invoices?month=${MONTH}`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Bring drafts up to date with the schedule" }).click();
    await page.getByText("3 drafts brought up to date.", { exact: false }).waitFor();
    assert.match(await row("Ash Birch").innerText(), /£115\.00/, "9 Jan at 35, then 16 and 23 Jan at 40");
    assert.match(await row("Rowan Oakley").innerText(), /5 lines[\s\S]*£162\.50/, "4 and 11 Jan at 35, 18 and 25 Jan at 40, plus the line added by hand");

    // ---- Send everything in one go ----
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Send all 3 drafts to families" }).click();
    await page.getByRole("button", { name: "Yes, send" }).click();
    await page.getByText("3 invoices sent. Each family can now see their own on their home screen.").waitFor();
    assert.equal(await page.getByText("Sent", { exact: true }).count(), 3);
    await shot(page, "tutor-invoices-sent");
    const { data: sentRow } = await supabase.from("invoices").select("payment_note, status").eq("id", rowanInvoice.id).single();
    assert.deepEqual(sentRow, { payment_note: "Please pay within 5 days. Thank you.", status: "sent" }, "the details in force when it is sent are the ones printed");
    await family.reload();
    await family.getByRole("link", { name: "Open the invoice for January 2027, £162.50, to pay" }).waitFor();
    assert.deepEqual(problems, []);
  } finally {
    await phone.close();
    await other.close();
    await tidy();
  }
}

/**
 * Data protection tools: see and download everything held about a family, the reminder once
 * an ex-student's records are older than the time set, and deleting a family for good (only
 * after they have left, only by typing the name), which removes records, photos and logins.
 */
async function dataWalkthrough(browser, page, shot) {
  const supabase = await asTutor();
  const stamp = Date.now().toString(36);
  const name = `Departed Sample ${stamp}`;
  const email = `departed.${stamp}@sample.example`;
  const other = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
  let studentId;
  try {
    // A made-up family with a parent login, a lesson and a sent invoice.
    const { data: student } = await supabase.from("students").insert({ full_name: name, year_group: "Year 5", notes: "Sample notes for the data test." }).select("id").single();
    studentId = student.id;
    const made = await supabase.functions.invoke("manage-logins", { body: { action: "create_parent", studentId, fullName: "Parent Sample", email, phone: "+44 7700 900155" } });
    assert.ok(made.data?.userId, "parent login created");
    await supabase.from("lessons").insert({ student_id: studentId, day: "2031-05-05", start_hour: 9, status: "confirmed" });
    const { data: invoice } = await supabase.from("invoices").insert({ student_id: studentId, month: "2031-05-01", number: `DATA-${stamp}`, status: "sent", bill_to_name: `Parents of ${name}` }).select("id").single();
    await supabase.from("invoices").update({ status: "draft" }).eq("id", invoice.id);
    await supabase.from("invoice_lines").insert({ invoice_id: invoice.id, description: "11 Plus 05/05/2031", unit_pence: 3500, lesson_day: "2031-05-05" });
    await supabase.from("invoices").update({ status: "sent" }).eq("id", invoice.id);

    // ---- Everything held, on one page and as a file ----
    await page.goto(`${BASE}/tutor/students/${studentId}`);
    await page.getByRole("heading", { name: "This family's records" }).waitFor();
    await page.getByText("Records can be deleted once Departed has left.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Delete all records for good" }).count(), 0, "a current student cannot be deleted");
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: "See everything held" }).click();
    await page.getByRole("heading", { name: `Everything held about ${name}`, level: 1 }).waitFor();
    for (const expected of [email, "+44 7700 900155", "Sample notes for the data test.", "Monday 5 May 2031, 9:00am", "11 Plus 05/05/2031: 1 at £35.00", `DATA-${stamp}`]) await page.getByText(expected, { exact: false }).first().waitFor();
    await shot(page, "tutor-family-record");
    const file = await page.request.get(`${BASE}/tutor/students/${studentId}/export`);
    assert.equal(file.status(), 200);
    assert.match(file.headers()["content-disposition"], /attachment; filename="Departed-Sample-.*-records-\d{4}-\d\d-\d\d\.json"/);
    const record = await file.json();
    assert.equal(record.student.name, name);
    assert.deepEqual(record.parents, [{ name: "Parent Sample", email, mobile: "+44 7700 900155" }]);
    assert.equal(record.lessons.length, 1);
    assert.equal(record.invoices[0].totalPence, 3500);
    // Nobody but the tutor can fetch it.
    const stranger = await other.newPage();
    await signIn(stranger, "hazel.oakley@sample.example");
    await stranger.waitForURL(`${BASE}/home`);
    assert.equal((await stranger.request.get(`${BASE}/tutor/students/${studentId}/export`)).status(), 404, "a parent cannot download anyone's records");
    await stranger.goto(`${BASE}/tutor/students/${studentId}/record`);
    await stranger.waitForURL(`${BASE}/home`);
    await stranger.close();

    // ---- Left two years ago: Settings reminds her. Changing the time changes the list. ----
    await supabase.from("students").update({ status: "left", left_at: new Date(Date.now() - 730 * 86_400_000).toISOString() }).eq("id", studentId);
    await page.goto(`${BASE}/tutor/settings`);
    await page.getByRole("heading", { name: "Keeping and deleting records" }).waitFor();
    await page.getByRole("link", { name: new RegExp(`${name}.*open to review and delete`) }).waitFor();
    await page.getByText(/A copy of the records for Departed Sample/).first().waitFor();
    await page.getByRole("heading", { name: "Keeping and deleting records" }).scrollIntoViewIfNeeded();
    await shot(page, "tutor-settings-retention");
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Keep an ex-student's records for").fill("36");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("link", { name: new RegExp(name) }).waitFor({ state: "detached" });
    await page.getByLabel("Keep an ex-student's records for").fill("12");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("link", { name: new RegExp(name) }).waitFor();

    // ---- Deleting for good: the name must be typed ----
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: new RegExp(name) }).click();
    await page.getByRole("heading", { name, level: 1 }).waitFor();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Delete all records for good" }).click();
    const confirm = page.getByRole("button", { name: "Delete for good" });
    assert.ok(await confirm.isDisabled(), "nothing happens until the name is typed");
    await page.getByLabel(`To confirm, type ${name}`).fill("Departed");
    assert.ok(await confirm.isDisabled());
    await page.getByLabel(`To confirm, type ${name}`).fill(name);
    await page.locator("form", { hasText: "Delete everything about" }).scrollIntoViewIfNeeded();
    await shot(page, "tutor-delete-family");
    await confirm.click();
    await page.getByText("That family's records have been deleted for good.", { exact: false }).waitFor();
    assert.deepEqual((await supabase.from("students").select("id").eq("id", studentId)).data, [], "the student is gone");
    assert.deepEqual((await supabase.from("profiles").select("id").eq("email", email)).data, [], "the parent's login is gone");
    assert.deepEqual((await supabase.from("invoices").select("id").eq("id", invoice.id)).data, [], "the invoice is gone");
    assert.deepEqual((await supabase.from("lessons").select("id").eq("day", "2031-05-05")).data, [], "the lesson is gone");
    const { data: log } = await supabase.from("data_actions").select("action, detail").order("created_at", { ascending: false }).limit(1);
    assert.equal(log[0].action, "delete");
    assert.ok(!log[0].detail.includes("Departed"), "the note of the deletion does not name the child");
    studentId = null;
  } finally {
    await other.close();
    await supabase.from("portal_settings").update({ keep_leavers_months: 12 }).eq("id", true);
    if (studentId) {
      const { data: links } = await supabase.from("student_parents").select("parent_id").eq("student_id", studentId);
      for (const link of links ?? []) await supabase.functions.invoke("manage-logins", { body: { action: "remove_login", userId: link.parent_id, studentId } });
      await supabase.from("students").delete().eq("id", studentId);
    }
  }
}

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
    await page.getByLabel("Title", { exact: true }).fill(subject);
    await page.getByLabel("Message", { exact: true }).fill("Please bring a pencil and a rubber.\nThe mock test starts at 10am and takes 50 minutes.");
    await page.getByRole("button", { name: "Send message" }).click();
    await page.locator("form [role=alert]").waitFor();
    assert.match(await page.locator("form [role=alert]").innerText(), /at least one student/);
    assert.equal(await page.getByLabel("Title", { exact: true }).inputValue(), subject);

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
    // Two sample lessons fall on these dates. The walkthrough's own "tomorrow" lesson adds a third when tomorrow is one of them.
    await page.getByText(/^[23] notices prepared\.$/).waitFor();
    await page.getByText("Reminder from 11+ by Maithili: Rowan's lesson is on Monday 7 December at 5:00pm.").waitFor();
    await page.getByText("Reminder from 11+ by Maithili: Willow's lesson is on Tuesday 8 December at 4:00pm.").waitFor();
    assert.equal(await page.getByLabel("Lessons from").inputValue(), "2026-12-07");
    await page.getByRole("button", { name: "Prepare notices" }).click();
    await page.getByText(/Nothing new to prepare/).waitFor();
    const prepared = await page.getByText("Waiting to send").count();
    assert.ok(prepared === 2 || prepared === 3, `one notice per parent per lesson (found ${prepared})`);
    const link = await page.getByRole("link", { name: "Open in WhatsApp" }).first().getAttribute("href");
    assert.match(link, /^https:\/\/wa\.me\/447700900\d{3}\?text=Reminder/);
    const mail = await page.getByRole("link", { name: "Open in email" }).first().getAttribute("href");
    assert.match(mail, /^mailto:[a-z.]+@sample\.example\?subject=Lesson%20reminder&body=Reminder/);
    await page.getByRole("button", { name: "I have sent this" }).first().click();
    await page.getByText(/^Sent \d/).waitFor();
    assert.equal(await page.getByText("Waiting to send").count(), prepared - 1);
    await shot(page, "tutor-lesson-notices");
    await page.getByRole("button", { name: /^Remove the notice/ }).first().click();
    await page.getByRole("button", { name: /^Remove the notice/ }).nth(prepared - 1).waitFor({ state: "detached" });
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
