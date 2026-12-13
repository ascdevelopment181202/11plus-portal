// Security rules test: signs in as each sample person and checks what the database lets them see.
// Run with: npm run test:security   (needs DEMO_PASSWORD in .env.test.local)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
const client = () =>
  createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });

async function signedIn(email) {
  const supabase = client();
  const { error } = await supabase.auth.signInWithPassword({ email, password: env.DEMO_PASSWORD });
  assert.equal(error, null, `sign in as ${email}`);
  return supabase;
}
const names = (rows) => rows.map((r) => r.full_name).sort();

test("a visitor who is not signed in sees nothing", async () => {
  const supabase = client();
  for (const table of ["profiles", "students", "student_parents"]) {
    const { data } = await supabase.from(table).select("*");
    assert.deepEqual(data ?? [], [], table);
  }
});

test("the tutor sees every student, including ex-students", async () => {
  const supabase = await signedIn("tutor@sample.example");
  const { data } = await supabase.from("students").select("full_name");
  assert.deepEqual(names(data), ["Ash Birch", "Juniper Maple", "Rowan Oakley", "Willow Birch"]);
});

test("a parent sees only their own child", async () => {
  const supabase = await signedIn("hazel.oakley@sample.example");
  const { data: students } = await supabase.from("students").select("full_name");
  assert.deepEqual(names(students), ["Rowan Oakley"]);
  const { data: profiles } = await supabase.from("profiles").select("full_name");
  assert.deepEqual(names(profiles), ["Hazel Oakley"]);
  const { data: links } = await supabase.from("student_parents").select("*");
  assert.equal(links.length, 1);
});

test("a parent with two children sees both and nobody else", async () => {
  const supabase = await signedIn("jasper.birch@sample.example");
  const { data } = await supabase.from("students").select("full_name");
  assert.deepEqual(names(data), ["Ash Birch", "Willow Birch"]);
});

test("the parent of an ex-student sees no students", async () => {
  const supabase = await signedIn("clementine.maple@sample.example");
  const { data } = await supabase.from("students").select("full_name");
  assert.deepEqual(data, []);
});

test("a child sees only themselves", async () => {
  const supabase = await signedIn("rowan.oakley@portal-login.invalid");
  const { data } = await supabase.from("students").select("full_name");
  assert.deepEqual(names(data), ["Rowan Oakley"]);
});

test("a parent cannot make themselves a tutor or change any data", async () => {
  const supabase = await signedIn("hazel.oakley@sample.example");
  const { data: me } = await supabase.auth.getUser();
  await supabase.from("profiles").update({ role: "tutor" }).eq("id", me.user.id);
  const { data: after } = await supabase.from("profiles").select("role").eq("id", me.user.id).single();
  assert.equal(after.role, "parent");

  const { error: insertError } = await supabase.from("students").insert({ full_name: "Intruder" });
  assert.ok(insertError, "insert must be refused");
  await supabase.from("students").update({ full_name: "Changed" }).neq("full_name", "");
  const { data: students } = await supabase.from("students").select("full_name");
  assert.deepEqual(names(students), ["Rowan Oakley"]);
  await supabase.from("students").delete().neq("full_name", "");
  const { data: still } = await supabase.from("students").select("full_name");
  assert.equal(still.length, 1);
});

// ---- Day 2: groups, contact details and the tutor-only logins function ----

async function manageLogins(supabase, body) {
  const { data: session } = await supabase.auth.getSession();
  const response = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/manage-logins`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${session.session?.access_token ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

test("families cannot see groups or other parents' contact details", async () => {
  const supabase = await signedIn("hazel.oakley@sample.example");
  const { data: groups } = await supabase.from("groups").select("*");
  assert.deepEqual(groups, []);
  const { data: members } = await supabase.from("student_groups").select("*");
  assert.deepEqual(members, []);
  const { data: profiles } = await supabase.from("profiles").select("full_name, email, phone");
  assert.equal(profiles.length, 1);
  assert.equal(profiles[0].full_name, "Hazel Oakley");
});

test("only the tutor can create, reset or remove logins", async () => {
  const visitor = client();
  assert.ok((await manageLogins(visitor, { action: "reset_password", userId: "x" })).status >= 401);

  const parent = await signedIn("hazel.oakley@sample.example");
  const { data: me } = await parent.auth.getUser();
  const refused = await manageLogins(parent, { action: "reset_password", userId: me.user.id });
  assert.equal(refused.status, 403);
  const refusedCreate = await manageLogins(parent, { action: "create_child", studentId: "x", username: "intruder" });
  assert.equal(refusedCreate.status, 403);
});

test("the tutor can give a child a login, which then works and sees only that child", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: ash } = await tutor.from("students").select("id, user_id").eq("full_name", "Ash Birch").single();
  if (ash.user_id) await manageLogins(tutor, { action: "remove_login", userId: ash.user_id, studentId: ash.id });

  const username = `ash.test.${Date.now().toString(36)}`;
  const made = await manageLogins(tutor, { action: "create_child", studentId: ash.id, username });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  assert.match(made.body.temporaryPassword, /^[a-z0-9]{5}-[a-z0-9]{5}$/);

  const child = client();
  const { error } = await child.auth.signInWithPassword({
    email: `${username}@portal-login.invalid`,
    password: made.body.temporaryPassword,
  });
  assert.equal(error, null);
  const { data: seen } = await child.from("students").select("full_name");
  assert.deepEqual(names(seen), ["Ash Birch"]);

  // A new password replaces the old one.
  const reset = await manageLogins(tutor, { action: "reset_password", userId: made.body.userId });
  assert.equal(reset.status, 200);
  const stale = await client().auth.signInWithPassword({
    email: `${username}@portal-login.invalid`,
    password: made.body.temporaryPassword,
  });
  assert.ok(stale.error, "the old password must stop working");

  // The tutor's own login can never be reset or removed through this function.
  const { data: tutorUser } = await tutor.auth.getUser();
  assert.equal((await manageLogins(tutor, { action: "reset_password", userId: tutorUser.user.id })).status, 404);

  const removed = await manageLogins(tutor, { action: "remove_login", userId: made.body.userId, studentId: ash.id });
  assert.equal(removed.status, 200);
  const { data: after } = await tutor.from("students").select("user_id").eq("id", ash.id).single();
  assert.equal(after.user_id, null);
});

// ---- Day 3: the schedule ----

test("a family sees only its own child's lessons and cannot change the schedule", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: all } = await tutor.from("lessons").select("student_id, students(full_name)");
  assert.ok(all.length > 5, "the tutor sees every lesson");

  const parent = await signedIn("hazel.oakley@sample.example");
  const { data: mine } = await parent.from("lessons").select("id, day, start_hour, students(full_name)");
  assert.ok(mine.length > 0);
  assert.ok(mine.every((lesson) => lesson.students.full_name === "Rowan Oakley"), "only Rowan's lessons");
  const { data: closed } = await parent.from("not_teaching_days").select("*");
  assert.deepEqual(closed, []);

  const { data: rowan } = await parent.from("students").select("id").single();
  const { error: insertError } = await parent.from("lessons").insert({ student_id: rowan.id, day: "2031-01-06", start_hour: 17 });
  assert.ok(insertError, "a parent cannot add a lesson");
  await parent.from("lessons").update({ status: "cancelled" }).eq("id", mine[0].id);
  await parent.from("lessons").delete().eq("id", mine[0].id);
  const { data: after } = await tutor.from("lessons").select("id, status").eq("id", mine[0].id).single();
  assert.ok(after, "the lesson is still there");
  const { error: closeError } = await parent.from("not_teaching_days").insert({ day: "2031-01-06" });
  assert.ok(closeError, "a parent cannot mark dates as not teaching");
});

test("the parent of an ex-student sees no lessons", async () => {
  const supabase = await signedIn("clementine.maple@sample.example");
  const { data } = await supabase.from("lessons").select("id");
  assert.deepEqual(data, []);
});

test("two lessons cannot share a slot, and the lunch hour is not a slot", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: students } = await tutor.from("students").select("id").eq("status", "current").limit(2);
  await tutor.from("lessons").delete().eq("day", "2031-01-07");
  const first = await tutor.from("lessons").insert({ student_id: students[0].id, day: "2031-01-07", start_hour: 17 });
  assert.equal(first.error, null);
  const second = await tutor.from("lessons").insert({ student_id: students[1].id, day: "2031-01-07", start_hour: 17 });
  assert.ok(second.error, "the slot is already taken");
  const lunch = await tutor.from("lessons").insert({ student_id: students[0].id, day: "2031-01-07", start_hour: 13 });
  assert.ok(lunch.error, "13:00 is the lunch break");
  await tutor.from("lessons").delete().eq("day", "2031-01-07");
});

// ---- Day 4: messages and lesson notices ----

test("a family sees only messages sent to its own child, and never who else received them", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: all } = await tutor.from("messages").select("id, subject");
  const everyone = all.find((m) => m.subject === "Christmas break");
  const birchOnly = all.find((m) => m.subject === "Bring your times tables sheet");
  assert.ok(everyone && birchOnly, "the sample messages exist");

  const hazel = await signedIn("hazel.oakley@sample.example");
  const { data: hers } = await hazel.from("messages").select("subject");
  assert.ok(hers.some((m) => m.subject === "Christmas break"));
  assert.ok(!hers.some((m) => m.subject === "Bring your times tables sheet"), "not sent to Rowan");
  const { data: rows } = await hazel.from("message_recipients").select("message_id, students(full_name)").eq("message_id", everyone.id);
  assert.equal(rows.length, 1, "only her own child's row, not the other recipients");
  assert.equal(rows[0].students.full_name, "Rowan Oakley");

  const jasper = await signedIn("jasper.birch@sample.example");
  const { data: his } = await jasper.from("messages").select("subject");
  assert.ok(his.some((m) => m.subject === "Bring your times tables sheet"));
  const { data: reads } = await jasper.from("message_reads").select("*");
  const { data: me } = await jasper.auth.getUser();
  assert.ok(reads.every((r) => r.user_id === me.user.id), "nobody sees when another family opened a message");

  const leaver = await signedIn("clementine.maple@sample.example");
  const { data: none } = await leaver.from("messages").select("id");
  assert.deepEqual(none, []);
});

test("a family cannot send, change or remove messages, or mark a message that was not theirs", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: birchOnly } = await tutor.from("messages").select("id").eq("subject", "Bring your times tables sheet").single();
  const { data: everyone } = await tutor.from("messages").select("id").eq("subject", "Christmas break").single();

  const hazel = await signedIn("hazel.oakley@sample.example");
  const { data: rowan } = await hazel.from("students").select("id").single();
  assert.ok((await hazel.from("messages").insert({ subject: "Intruder", body: "x" })).error, "cannot send");
  assert.ok((await hazel.from("message_recipients").insert({ message_id: birchOnly.id, student_id: rowan.id })).error, "cannot add herself");
  await hazel.from("messages").update({ subject: "Changed" }).eq("id", everyone.id);
  await hazel.from("messages").delete().eq("id", everyone.id);
  await hazel.from("message_recipients").delete().eq("message_id", everyone.id);
  const { data: still } = await tutor.from("messages").select("subject, message_recipients(student_id)").eq("id", everyone.id).single();
  assert.equal(still.subject, "Christmas break");
  assert.equal(still.message_recipients.length, 3);

  assert.ok((await hazel.from("message_reads").insert({ message_id: birchOnly.id })).error, "cannot mark a message she cannot read");
  const { data: jasper } = await tutor.from("profiles").select("id").eq("full_name", "Jasper Birch").single();
  assert.ok((await hazel.from("message_reads").insert({ message_id: everyone.id, user_id: jasper.id })).error, "cannot mark as someone else");
});

test("lesson notices and their switches are for the tutor only, and the tutor cannot switch sending on", async () => {
  const hazel = await signedIn("hazel.oakley@sample.example");
  assert.deepEqual((await hazel.from("lesson_notices").select("id")).data, []);
  assert.deepEqual((await hazel.from("notice_channels").select("*")).data, []);
  const { data: rowan } = await hazel.from("students").select("id").single();
  const { data: me } = await hazel.auth.getUser();
  const attempt = await hazel.from("lesson_notices").insert({ student_id: rowan.id, parent_id: me.user.id, kind: "reminder", lesson_day: "2031-01-06", lesson_hour: 17, body: "x" });
  assert.ok(attempt.error, "a parent cannot write a notice");

  const tutor = await signedIn("tutor@sample.example");
  await tutor.from("notice_channels").update({ enabled: true }).neq("channel", "");
  const { data: channels } = await tutor.from("notice_channels").select("channel, enabled");
  assert.equal(channels.length, 3);
  assert.ok(channels.every((c) => c.enabled === false), "all stay off");
});

// ---- Day 5: the library and work given to students ----

test("a family sees only work given to its own child, and nothing else in the library", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: all } = await tutor.from("library_items").select("id, title, file_path");
  assert.ok(all.length >= 6, "the sample library is there (run node tests/seed-library.mjs)");

  const hazel = await signedIn("hazel.oakley@sample.example");
  const { data: hers } = await hazel.from("library_items").select("title");
  assert.deepEqual(hers.map((i) => i.title).sort(), ["Odd one out: the method", "Synonyms, set 1"]);
  const { data: work } = await hazel.from("assignments").select("students(full_name)");
  assert.ok(work.length >= 1 && work.every((a) => a.students.full_name === "Rowan Oakley"));
  assert.deepEqual((await hazel.from("library_folders").select("id")).data, [], "folders are not visible to families");

  const jasper = await signedIn("jasper.birch@sample.example");
  const { data: his } = await jasper.from("library_items").select("title");
  assert.deepEqual(his.map((i) => i.title).sort(), ["Adding fractions", "Fractions practice", "Times tables sheet"]);
  const { data: opens } = await jasper.from("assignment_opens").select("user_id");
  const { data: me } = await jasper.auth.getUser();
  assert.ok(opens.every((o) => o.user_id === me.user.id), "nobody sees when another family opened something");

  const leaver = await signedIn("clementine.maple@sample.example");
  assert.deepEqual((await leaver.from("library_items").select("id")).data, []);
  assert.deepEqual((await leaver.from("assignments").select("id")).data, []);
});

test("stored files open only for the family they were given to, and only while they are given", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: items } = await tutor.from("library_items").select("id, title, file_path");
  const path = (title) => items.find((i) => i.title === title).file_path;
  const hazel = await signedIn("hazel.oakley@sample.example");
  const files = hazel.storage.from("library");

  assert.ok((await files.createSignedUrl(path("Synonyms, set 1"), 30)).data?.signedUrl, "her child's worksheet opens");
  assert.ok((await files.createSignedUrl(path("Times tables sheet"), 30)).error, "another family's worksheet does not");
  assert.ok((await files.download(path("Sequences"))).error, "something never given out does not");
  const seen = (await files.list("documents")).data ?? [];
  assert.deepEqual(seen.map((entry) => entry.name), [path("Synonyms, set 1").split("/")[1]], "browsing shows her child's file and nothing else in the library");

  // Give it, and it opens. Take it back, and it stops.
  const { data: rowan } = await tutor.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  const sequences = items.find((i) => i.title === "Sequences");
  const { data: given, error } = await tutor.from("assignments").insert({ batch_id: crypto.randomUUID(), item_id: sequences.id, student_id: rowan.id, note: "security test" }).select("id").single();
  assert.equal(error, null);
  try {
    assert.ok((await files.createSignedUrl(sequences.file_path, 30)).data?.signedUrl, "opens once given");
  } finally {
    await tutor.from("assignments").delete().eq("id", given.id);
  }
  assert.ok((await files.createSignedUrl(sequences.file_path, 30)).error, "stops once taken back");

  // A family cannot add, replace or delete files.
  assert.ok((await files.upload("documents/intruder/evil.txt", "x", { contentType: "text/plain" })).error);
  assert.ok((await files.createSignedUploadUrl("documents/intruder/evil.txt")).error);
  await files.remove([path("Synonyms, set 1")]);
  assert.ok((await tutor.storage.from("library").createSignedUrl(path("Synonyms, set 1"), 30)).data?.signedUrl, "the file is still there");

  // Someone who is not signed in gets nothing.
  const anon = client();
  assert.ok((await anon.storage.from("library").createSignedUrl(path("Synonyms, set 1"), 30)).error);
  assert.deepEqual((await anon.from("library_items").select("id")).data ?? [], []);
});

test("a family cannot give out work, change the library, or mark work that is not theirs", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: items } = await tutor.from("library_items").select("id, title");
  const sequences = items.find((i) => i.title === "Sequences");
  const { data: birch } = await tutor.from("assignments").select("id, students!inner(full_name)").eq("students.full_name", "Willow Birch").limit(1).single();

  const hazel = await signedIn("hazel.oakley@sample.example");
  const { data: rowan } = await hazel.from("students").select("id").single();
  assert.ok((await hazel.from("assignments").insert({ batch_id: crypto.randomUUID(), item_id: sequences.id, student_id: rowan.id })).error, "cannot give herself a worksheet");
  assert.ok((await hazel.from("library_items").insert({ title: "x", file_path: "documents/x/x.pdf", file_name: "x.pdf", mime_type: "application/pdf", size_bytes: 1 })).error);
  assert.ok((await hazel.from("library_folders").insert({ name: "Intruder" })).error);
  await hazel.from("library_items").update({ title: "Changed" }).neq("title", "");
  await hazel.from("library_items").delete().neq("title", "");
  await hazel.from("assignments").delete().neq("note", "never");
  const { data: after } = await tutor.from("library_items").select("title");
  assert.equal(after.length, items.length);
  assert.ok(!after.some((i) => i.title === "Changed"));
  assert.ok((await hazel.from("assignment_opens").insert({ assignment_id: birch.id })).error, "cannot mark another family's work as opened");
});

// ---- Day 6: repeated assignments ----

test("a repeat that has not arrived yet is invisible to the family: the entry, the worksheet and the file", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: sequences } = await tutor.from("library_items").select("id, file_path").eq("title", "Sequences").single();
  const { data: rowan } = await tutor.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  const batch = crypto.randomUUID();
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await tutor.from("assignments").insert([
    { batch_id: batch, item_id: sequences.id, student_id: rowan.id, note: "security repeat", available_on: "2099-01-01", occurrence: 2, occurrences: 2, repeat_days: 7 },
  ]);
  assert.equal(error, null);
  const hazel = await signedIn("hazel.oakley@sample.example");
  try {
    assert.deepEqual((await hazel.from("assignments").select("id").eq("batch_id", batch)).data, [], "the future entry is hidden");
    assert.deepEqual((await hazel.from("library_items").select("id").eq("id", sequences.id)).data, [], "so is the worksheet");
    assert.ok((await hazel.storage.from("library").createSignedUrl(sequences.file_path, 30)).error, "and the file");
    // Once its date arrives it appears, with nothing else needing to run.
    await tutor.from("assignments").update({ available_on: today }).eq("batch_id", batch);
    assert.equal((await hazel.from("assignments").select("id").eq("batch_id", batch)).data.length, 1);
    assert.ok((await hazel.storage.from("library").createSignedUrl(sequences.file_path, 30)).data?.signedUrl);
    // A family cannot bring a date forward.
    await tutor.from("assignments").update({ available_on: "2099-01-01" }).eq("batch_id", batch);
    await hazel.from("assignments").update({ available_on: today }).eq("batch_id", batch);
    assert.deepEqual((await hazel.from("assignments").select("id").eq("batch_id", batch)).data, []);
  } finally {
    await tutor.from("assignments").delete().eq("batch_id", batch);
  }
});

// ---- Day 7: videos ----

test("a video plays only for the family it was given to, and families cannot add or remove videos", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: videos } = await tutor.from("library_items").select("id, title, file_path").eq("kind", "video");
  assert.ok(videos.length >= 3, "the sample videos are there (run node tests/seed-library.mjs)");
  const path = (title) => videos.find((v) => v.title === title).file_path;

  const hazel = await signedIn("hazel.oakley@sample.example");
  const files = hazel.storage.from("videos");
  assert.ok((await files.createSignedUrl(path("Odd one out: the method"), 30)).data?.signedUrl, "her child's video plays");
  assert.ok((await files.createSignedUrl(path("Adding fractions"), 30)).error, "another family's video does not");
  assert.ok((await files.createSignedUrl(path("The nine times table trick"), 30)).error, "a video never given out does not");
  assert.ok((await files.upload("videos/intruder/x.mp4", "x", { contentType: "video/mp4" })).error, "cannot add a video");
  await files.remove([path("Odd one out: the method")]);
  assert.ok((await tutor.storage.from("videos").createSignedUrl(path("Odd one out: the method"), 30)).data?.signedUrl, "the video is still there");

  const leaver = await signedIn("clementine.maple@sample.example");
  assert.ok((await leaver.storage.from("videos").createSignedUrl(path("Odd one out: the method"), 30)).error, "an ex-student's family cannot play anything");
  const anon = client();
  assert.ok((await anon.storage.from("videos").createSignedUrl(path("Odd one out: the method"), 30)).error, "nor can someone who is not signed in");
});

// ---- Day 8: video protection ----

test("the moment a student is moved to ex-students, the family can no longer play their videos or open their worksheets", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: video } = await tutor.from("library_items").select("file_path").eq("title", "Odd one out: the method").single();
  const { data: sheet } = await tutor.from("library_items").select("file_path").eq("title", "Synonyms, set 1").single();
  const { data: rowan } = await tutor.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  const hazel = await signedIn("hazel.oakley@sample.example");
  assert.ok((await hazel.storage.from("videos").createSignedUrl(video.file_path, 30)).data?.signedUrl, "plays while current");
  await tutor.from("students").update({ status: "left" }).eq("id", rowan.id);
  try {
    assert.ok((await hazel.storage.from("videos").createSignedUrl(video.file_path, 30)).error, "video stops");
    assert.ok((await hazel.storage.from("library").createSignedUrl(sheet.file_path, 30)).error, "worksheet stops");
    assert.deepEqual((await hazel.from("assignments").select("id")).data, []);
    assert.deepEqual((await hazel.from("messages").select("id")).data, []);
  } finally {
    await tutor.from("students").update({ status: "current", left_at: null }).eq("id", rowan.id);
  }
  assert.ok((await hazel.storage.from("videos").createSignedUrl(video.file_path, 30)).data?.signedUrl, "and comes back if they return");
});

// ---- Day 9: mock tests ----

test("families cannot read test questions or answers, write tests, or give themselves a test", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const { data: tests } = await tutor.from("mock_tests").select("id, title, status, test_questions(id)");
  const maths = tests.find((t) => t.title === "Maths mock test 1");
  const draft = tests.find((t) => t.title === "Verbal reasoning practice");
  assert.ok(maths && draft, "the sample tests exist");
  assert.equal(maths.test_questions.length, 6);

  // The family the test was given to sees that it exists, and nothing inside it.
  const jasper = await signedIn("jasper.birch@sample.example");
  const { data: his } = await jasper.from("mock_tests").select("title, minutes");
  assert.deepEqual(his, [{ title: "Maths mock test 1", minutes: 30 }]);
  assert.deepEqual((await jasper.from("test_questions").select("id")).data, [], "no questions before a sitting starts");
  assert.deepEqual((await jasper.from("test_answer_keys").select("question_id")).data, [], "no answers");
  const { data: embedded } = await jasper.from("mock_tests").select("title, test_questions(prompt, test_answer_keys(correct_option))");
  assert.deepEqual(embedded[0].test_questions, [], "not through the test either");

  // A family it was not given to sees nothing at all, and nobody sees a draft.
  const hazel = await signedIn("hazel.oakley@sample.example");
  assert.deepEqual((await hazel.from("mock_tests").select("id")).data, []);
  assert.deepEqual((await hazel.from("test_assignments").select("id")).data, []);
  const { data: rowan } = await hazel.from("students").select("id").single();
  assert.ok((await hazel.from("test_assignments").insert({ batch_id: crypto.randomUUID(), test_id: maths.id, student_id: rowan.id })).error, "cannot give herself the test");
  assert.ok((await hazel.from("mock_tests").insert({ title: "Intruder" })).error);
  assert.ok((await hazel.from("test_questions").insert({ test_id: maths.id, position: 9, kind: "written", prompt: "x" })).error);
  await jasper.from("mock_tests").update({ minutes: 240 }).eq("id", maths.id);
  await jasper.from("test_answer_keys").update({ correct_option: 0 }).neq("accepted", "{zzz}");
  await jasper.from("test_assignments").delete().eq("test_id", maths.id);
  const { data: after } = await tutor.from("mock_tests").select("minutes, test_assignments(id)").eq("id", maths.id).single();
  assert.equal(after.minutes, 30);
  assert.equal(after.test_assignments.length, 2);

  const leaver = await signedIn("clementine.maple@sample.example");
  assert.deepEqual((await leaver.from("mock_tests").select("id")).data, []);
  const anon = client();
  assert.deepEqual((await anon.from("test_questions").select("id")).data ?? [], []);
});

// ---- Day 10: sitting, marking and results ----

/** A small finished test given to Rowan, made by the tutor for one test and removed afterwards. */
async function temporaryTest(tutor, { allowOnScreen }) {
  const { data: test } = await tutor.from("mock_tests").insert({ title: `Security check ${crypto.randomUUID().slice(0, 8)}`, minutes: 10, status: "ready", allow_on_screen: allowOnScreen }).select("id").single();
  const ids = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
  await tutor.from("test_questions").insert([
    { id: ids[0], test_id: test.id, position: 1, kind: "choice", prompt: "2 + 2?", options: ["3", "4", "5"], marks: 1 },
    { id: ids[1], test_id: test.id, position: 2, kind: "short", prompt: "Capital of France?", options: [], marks: 2 },
    { id: ids[2], test_id: test.id, position: 3, kind: "written", prompt: "Explain.", options: [], marks: 3 },
  ]);
  const keys = await tutor.from("test_answer_keys").insert([
    { question_id: ids[0], correct_option: 1, accepted: [], mark_scheme: null },
    { question_id: ids[1], correct_option: null, accepted: ["Paris"], mark_scheme: null },
    { question_id: ids[2], correct_option: null, accepted: [], mark_scheme: "Secret marking notes" },
  ]);
  assert.equal(keys.error, null);
  const { data: rowan } = await tutor.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  const { data: assignment } = await tutor.from("test_assignments").insert({ batch_id: crypto.randomUUID(), test_id: test.id, student_id: rowan.id }).select("id").single();
  return { testId: test.id, questionIds: ids, studentId: rowan.id, assignmentId: assignment.id, remove: () => tutor.from("mock_tests").delete().eq("id", test.id) };
}

test("a paper sitting: questions appear on starting, answers only after marking, and photos stay private", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const hazel = await signedIn("hazel.oakley@sample.example");
  const jasper = await signedIn("jasper.birch@sample.example");
  const t = await temporaryTest(tutor, { allowOnScreen: false });
  const paths = [];
  try {
    const start = (who, mode, extra = {}) => who.from("test_attempts").insert({ assignment_id: t.assignmentId, test_id: t.testId, student_id: t.studentId, mode, minutes: 10, ...extra }).select("id").single();
    assert.deepEqual((await hazel.from("test_questions").select("id").eq("test_id", t.testId)).data, [], "no questions before starting");
    assert.ok((await jasper.from("test_attempts").insert({ assignment_id: t.assignmentId, test_id: t.testId, student_id: t.studentId, mode: "paper", minutes: 10 })).error, "another family cannot start it");
    assert.ok((await start(hazel, "screen")).error, "on screen is refused unless the tutor allows it");
    assert.ok((await start(hazel, "paper", { score: 6, out_of: 6, marked_at: new Date().toISOString() })).error, "cannot start it already marked");
    assert.ok((await start(hazel, "paper", { minutes: 240 })).error, "cannot give themselves more time");
    const { data: attempt, error } = await start(hazel, "paper");
    assert.equal(error, null);

    // Started: the questions are there. The answers are not.
    assert.equal((await hazel.from("test_questions").select("id").eq("test_id", t.testId)).data.length, 3);
    assert.deepEqual((await hazel.from("test_answer_keys").select("question_id").in("question_id", t.questionIds)).data, [], "no answers during the test");
    assert.deepEqual((await jasper.from("test_questions").select("id").eq("test_id", t.testId)).data, [], "another family still sees no questions");

    // Handing in needs a photo. Photos belong to this sitting only.
    assert.ok((await hazel.rpc("hand_in_test", { p_attempt: attempt.id })).error, "nothing to hand in yet");
    const path = `attempts/${attempt.id}/${crypto.randomUUID()}.png`;
    paths.push(path);
    assert.equal((await hazel.storage.from("test-uploads").upload(path, Buffer.from("fake image"), { contentType: "image/png" })).error, null);
    assert.equal((await hazel.from("test_uploads").insert({ attempt_id: attempt.id, file_path: path, file_name: "sheet.png", mime_type: "image/png", size_bytes: 10 })).error, null);
    assert.ok((await jasper.storage.from("test-uploads").upload(`attempts/${attempt.id}/${crypto.randomUUID()}.png`, Buffer.from("x"), { contentType: "image/png" })).error, "another family cannot add to it");
    assert.ok((await jasper.storage.from("test-uploads").createSignedUrl(path, 30)).error, "or see the photo");
    assert.deepEqual((await jasper.from("test_uploads").select("id").eq("attempt_id", attempt.id)).data, []);
    assert.ok((await jasper.rpc("hand_in_test", { p_attempt: attempt.id })).error, "or hand it in");
    assert.ok((await hazel.storage.from("test-uploads").upload(`attempts/${crypto.randomUUID()}/x.png`, Buffer.from("x"), { contentType: "image/png" })).error, "no uploads outside her own sitting");

    assert.equal((await hazel.rpc("hand_in_test", { p_attempt: attempt.id })).error, null);
    assert.ok((await hazel.storage.from("test-uploads").upload(`attempts/${attempt.id}/${crypto.randomUUID()}.png`, Buffer.from("x"), { contentType: "image/png" })).error, "no more photos after handing in");
    await hazel.from("test_uploads").delete().eq("attempt_id", attempt.id);
    await hazel.storage.from("test-uploads").remove([path]);
    assert.equal((await tutor.from("test_uploads").select("id").eq("attempt_id", attempt.id)).data.length, 1, "and none removed");
    assert.ok((await tutor.storage.from("test-uploads").createSignedUrl(path, 30)).data?.signedUrl, "the tutor can see the photo");

    // A family cannot mark their own test or change the sitting.
    assert.ok((await hazel.from("test_marks").insert({ attempt_id: attempt.id, question_id: t.questionIds[0], awarded: 1 })).error);
    await hazel.from("test_attempts").update({ score: 6, out_of: 6, marked_at: new Date().toISOString() }).eq("id", attempt.id);
    await hazel.from("test_attempts").delete().eq("id", attempt.id);
    const { data: still } = await tutor.from("test_attempts").select("score, marked_at").eq("id", attempt.id).single();
    assert.deepEqual(still, { score: null, marked_at: null });
    assert.deepEqual((await hazel.from("test_answer_keys").select("question_id").in("question_id", t.questionIds)).data, [], "handed in but not marked: still no answers");

    // The tutor marks and releases. Now, and only now, the family sees marks and answers.
    await tutor.from("test_marks").insert(t.questionIds.map((id, index) => ({ attempt_id: attempt.id, question_id: id, awarded: index })));
    assert.deepEqual((await hazel.from("test_marks").select("awarded").eq("attempt_id", attempt.id)).data, [], "marks are hidden until released");
    await tutor.from("test_attempts").update({ marked_at: new Date().toISOString(), score: 3, out_of: 6 }).eq("id", attempt.id);
    assert.equal((await hazel.from("test_marks").select("awarded").eq("attempt_id", attempt.id)).data.length, 3);
    const { data: keys } = await hazel.from("test_answer_keys").select("mark_scheme").in("question_id", t.questionIds);
    assert.ok(keys.some((k) => k.mark_scheme === "Secret marking notes"), "answers and notes are shown in review");
    assert.deepEqual((await jasper.from("test_answer_keys").select("question_id").in("question_id", t.questionIds)).data, [], "but not to anyone else");
  } finally {
    await t.remove();
    await tutor.storage.from("test-uploads").remove(paths);
  }
});

test("an on-screen sitting: the clock is enforced by the database and marking is automatic", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const hazel = await signedIn("hazel.oakley@sample.example");
  const t = await temporaryTest(tutor, { allowOnScreen: true });
  try {
    const { data: attempt, error } = await hazel.from("test_attempts").insert({ assignment_id: t.assignmentId, test_id: t.testId, student_id: t.studentId, mode: "screen", minutes: 10 }).select("id").single();
    assert.equal(error, null);
    const answer = (questionId, value) => hazel.from("test_responses").upsert({ attempt_id: attempt.id, question_id: questionId, ...value }, { onConflict: "attempt_id,question_id" });
    assert.equal((await answer(t.questionIds[0], { choice: 1 })).error, null);
    assert.equal((await answer(t.questionIds[1], { answer: "  paris " })).error, null);
    assert.ok((await answer(crypto.randomUUID(), { answer: "x" })).error, "only this test's questions");

    // Time up (the tutor's login moves the start back two hours to simulate it): answers are refused.
    await tutor.from("test_attempts").update({ started_at: new Date(Date.now() - 2 * 3600 * 1000).toISOString() }).eq("id", attempt.id);
    assert.ok((await answer(t.questionIds[2], { answer: "late" })).error, "a new answer after time is refused");
    await answer(t.questionIds[0], { choice: 0 });
    const { data: kept } = await tutor.from("test_responses").select("choice").eq("attempt_id", attempt.id).eq("question_id", t.questionIds[0]).single();
    assert.equal(kept.choice, 1, "and an existing answer cannot be changed");

    assert.equal((await hazel.rpc("hand_in_test", { p_attempt: attempt.id })).error, null);
    const { data: marks } = await tutor.from("test_marks").select("question_id, awarded, auto").eq("attempt_id", attempt.id);
    const byQuestion = Object.fromEntries(marks.map((m) => [m.question_id, m]));
    assert.deepEqual(byQuestion[t.questionIds[0]], { question_id: t.questionIds[0], awarded: 1, auto: true });
    assert.equal(byQuestion[t.questionIds[1]].awarded, 2, "capitals and spaces are ignored");
    assert.equal(byQuestion[t.questionIds[2]], undefined, "the written answer waits for the tutor");
    assert.ok((await answer(t.questionIds[1], { answer: "London" })).error, "no changes after handing in");
    assert.deepEqual((await hazel.from("test_marks").select("awarded").eq("attempt_id", attempt.id)).data, [], "automatic marks are hidden until released too");
  } finally {
    await t.remove();
  }
});

test("handing work in: only for work that was asked for back, private to the family, and no feedback until it is returned", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const hazel = await signedIn("hazel.oakley@sample.example");
  const jasper = await signedIn("jasper.birch@sample.example");
  const { data: rowan } = await tutor.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  const { data: item } = await tutor.from("library_items").select("id").eq("title", "Synonyms, set 1").single();
  const batch = crypto.randomUUID();
  const give = (extra) => tutor.from("assignments").insert({ batch_id: batch, item_id: item.id, student_id: rowan.id, ...extra }).select("id").single();
  const { data: wanted } = await give({ hand_in: true });
  const { data: typedToo } = await give({ hand_in: true, allow_typed: true });
  const { data: plain } = await give({});
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const { data: later } = await give({ hand_in: true, available_on: tomorrow });
  assert.ok((await give({ allow_typed: true })).error, "typing cannot be allowed on work that is not handed back");
  const paths = [];
  const begin = (who, assignmentId, extra = {}) => who.from("work_submissions").insert({ assignment_id: assignmentId, student_id: rowan.id, ...extra }).select("id").single();
  try {
    // Beginning: only her own child's work, only where the tutor asked for it back, only once it has arrived.
    assert.ok((await begin(hazel, plain.id)).error, "not asked for back");
    assert.ok((await begin(hazel, later.id)).error, "not arrived yet");
    assert.ok((await begin(jasper, wanted.id)).error, "another family cannot begin it");
    assert.ok((await begin(hazel, wanted.id, { submitted_at: new Date().toISOString() })).error, "cannot be created already handed in");
    const { data: submission, error } = await begin(hazel, wanted.id);
    assert.equal(error, null);
    const { data: typedSubmission } = await begin(hazel, typedToo.id);

    // Nothing to hand in yet. Typing is refused where the tutor did not allow it.
    assert.ok((await hazel.rpc("hand_in_work", { p_submission: submission.id })).error, "nothing to hand in");
    await hazel.from("work_submissions").update({ typed_answer: "sneaky" }).eq("id", submission.id);
    assert.equal((await tutor.from("work_submissions").select("typed_answer").eq("id", submission.id).single()).data.typed_answer, null, "typing not allowed here");
    assert.equal((await hazel.from("work_submissions").update({ typed_answer: "1. big\n2. small" }).eq("id", typedSubmission.id).select("id")).data.length, 1, "typing allowed there");
    assert.ok((await hazel.from("work_submissions").update({ submitted_at: new Date().toISOString() }).eq("id", typedSubmission.id)).error, "a family cannot set the hand-in date itself");

    // Photos: hers only, in her own folder only, and invisible to another family.
    const path = `work/${submission.id}/${crypto.randomUUID()}.png`;
    paths.push(path);
    assert.equal((await hazel.storage.from("work-uploads").upload(path, Buffer.from("fake image"), { contentType: "image/png" })).error, null);
    assert.equal((await hazel.from("work_uploads").insert({ submission_id: submission.id, file_path: path, file_name: "page.png", mime_type: "image/png", size_bytes: 10 })).error, null);
    assert.ok((await hazel.storage.from("work-uploads").upload(`work/${crypto.randomUUID()}/x.png`, Buffer.from("x"), { contentType: "image/png" })).error, "no uploads outside her own work");
    assert.ok((await jasper.storage.from("work-uploads").upload(`work/${submission.id}/${crypto.randomUUID()}.png`, Buffer.from("x"), { contentType: "image/png" })).error, "another family cannot add to it");
    assert.ok((await jasper.storage.from("work-uploads").createSignedUrl(path, 30)).error, "or see the photo");
    assert.deepEqual((await jasper.from("work_uploads").select("id").eq("submission_id", submission.id)).data, []);
    assert.deepEqual((await jasper.from("work_submissions").select("id").in("id", [submission.id, typedSubmission.id])).data, []);
    assert.ok((await jasper.rpc("hand_in_work", { p_submission: submission.id })).error, "or hand it in");

    // Handed in: nothing more can be added, removed or typed.
    assert.equal((await hazel.rpc("hand_in_work", { p_submission: submission.id })).error, null);
    assert.equal((await hazel.rpc("hand_in_work", { p_submission: typedSubmission.id })).error, null, "typed answers alone can be handed in");
    assert.ok((await hazel.storage.from("work-uploads").upload(`work/${submission.id}/${crypto.randomUUID()}.png`, Buffer.from("x"), { contentType: "image/png" })).error, "no more photos after handing in");
    await hazel.from("work_uploads").delete().eq("submission_id", submission.id);
    await hazel.storage.from("work-uploads").remove([path]);
    assert.equal((await tutor.from("work_uploads").select("id").eq("submission_id", submission.id)).data.length, 1, "and none removed");
    await hazel.from("work_submissions").update({ typed_answer: "changed" }).eq("id", typedSubmission.id);
    assert.equal((await tutor.from("work_submissions").select("typed_answer").eq("id", typedSubmission.id).single()).data.typed_answer, "1. big\n2. small");
    assert.ok((await tutor.storage.from("work-uploads").createSignedUrl(path, 30)).data?.signedUrl, "the tutor can see the photo");

    // Feedback: a family cannot write it, and sees it only once the tutor returns it.
    assert.ok((await hazel.from("work_feedback").insert({ submission_id: submission.id, score: 10, out_of: 10, returned_at: new Date().toISOString() })).error);
    assert.ok((await tutor.from("work_feedback").insert({ submission_id: submission.id, score: 11, out_of: 10 })).error, "a mark cannot be more than the total");
    assert.equal((await tutor.from("work_feedback").insert({ submission_id: submission.id, score: 7, out_of: 10, comment: "Draft thoughts" })).error, null);
    assert.deepEqual((await hazel.from("work_feedback").select("score").eq("submission_id", submission.id)).data, [], "hidden until returned");
    await tutor.from("work_feedback").update({ returned_at: new Date().toISOString() }).eq("submission_id", submission.id);
    assert.deepEqual((await hazel.from("work_feedback").select("score, out_of, comment").eq("submission_id", submission.id)).data, [{ score: 7, out_of: 10, comment: "Draft thoughts" }]);
    assert.deepEqual((await jasper.from("work_feedback").select("score").eq("submission_id", submission.id)).data, [], "but not to anyone else");
    await hazel.from("work_feedback").update({ score: 10 }).eq("submission_id", submission.id);
    assert.equal((await tutor.from("work_feedback").select("score").eq("submission_id", submission.id).single()).data.score, 7);

    // Asking for it again is the tutor's call only. It removes the feedback and reopens the work.
    assert.ok((await hazel.rpc("reopen_work", { p_submission: submission.id })).error);
    assert.equal((await tutor.rpc("reopen_work", { p_submission: submission.id })).error, null);
    assert.deepEqual((await tutor.from("work_feedback").select("score").eq("submission_id", submission.id)).data, []);
    assert.equal((await hazel.rpc("hand_in_work", { p_submission: submission.id })).error, null, "and it can be handed in again");
  } finally {
    await tutor.from("assignments").delete().eq("batch_id", batch);
    await tutor.storage.from("work-uploads").remove(paths);
  }
});

test("invoices: a family sees only its own, only once sent, and can change nothing; children see none", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const hazel = await signedIn("hazel.oakley@sample.example");
  const jasper = await signedIn("jasper.birch@sample.example");
  const rowanLogin = await signedIn("rowan.oakley@portal-login.invalid");
  const { data: rowan } = await tutor.from("students").select("id").eq("full_name", "Rowan Oakley").single();
  const number = `TEST-${crypto.randomUUID().slice(0, 8)}`;
  const { data: invoice, error } = await tutor.from("invoices").insert({ student_id: rowan.id, month: "2031-03-01", number, bill_to_name: "Parents of Rowan Oakley", sort_code: "00-00-00" }).select("id").single();
  assert.equal(error, null);
  try {
    assert.equal((await tutor.from("invoice_lines").insert({ invoice_id: invoice.id, description: "11 Plus 03/03/2031", unit_pence: 3500, lesson_day: "2031-03-03" })).error, null);
    assert.ok((await tutor.from("invoices").insert({ student_id: rowan.id, month: "2031-03-01", number: `${number}-B` })).error, "one invoice per student per month");

    // A draft is the tutor's alone.
    assert.deepEqual((await hazel.from("invoices").select("id").eq("id", invoice.id)).data, [], "a draft is hidden from the family");
    assert.deepEqual((await hazel.from("invoice_lines").select("id").eq("invoice_id", invoice.id)).data, []);

    // Sent: her family sees it, with its lines. Nobody else does, and not the child's own login.
    await tutor.from("invoices").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", invoice.id);
    assert.equal((await hazel.from("invoices").select("id").eq("id", invoice.id)).data.length, 1);
    assert.equal((await hazel.from("invoice_lines").select("id").eq("invoice_id", invoice.id)).data.length, 1);
    assert.deepEqual((await jasper.from("invoices").select("id").eq("id", invoice.id)).data, [], "another family sees nothing");
    assert.deepEqual((await jasper.from("invoice_lines").select("id").eq("invoice_id", invoice.id)).data, []);
    assert.deepEqual((await rowanLogin.from("invoices").select("id")).data, [], "a child's own login sees no invoices");
    assert.deepEqual((await rowanLogin.from("invoice_lines").select("id")).data, []);

    // A family can change nothing: not the status, not a line, and cannot remove it.
    await hazel.from("invoices").update({ status: "paid" }).eq("id", invoice.id);
    await hazel.from("invoice_lines").update({ unit_pence: 1 }).eq("invoice_id", invoice.id);
    await hazel.from("invoice_lines").delete().eq("invoice_id", invoice.id);
    await hazel.from("invoices").delete().eq("id", invoice.id);
    assert.ok((await hazel.from("invoice_lines").insert({ invoice_id: invoice.id, description: "Refund", unit_pence: -3500 })).error);
    assert.equal((await tutor.from("invoices").select("status").eq("id", invoice.id).single()).data.status, "sent");
    assert.deepEqual((await tutor.from("invoice_lines").select("unit_pence").eq("invoice_id", invoice.id)).data, [{ unit_pence: 3500 }]);

    // Once sent, even the tutor's login cannot alter the lines until she reopens it.
    assert.ok((await tutor.from("invoice_lines").insert({ invoice_id: invoice.id, description: "Extra", unit_pence: 500 })).error, "no new lines on a sent invoice");
    await tutor.from("invoice_lines").update({ unit_pence: 9999 }).eq("invoice_id", invoice.id);
    assert.deepEqual((await tutor.from("invoice_lines").select("unit_pence").eq("invoice_id", invoice.id)).data, [{ unit_pence: 3500 }], "sent lines are fixed");

    // The business details and price list are never readable by a family, or changeable.
    for (const family of [hazel, rowanLogin]) {
      assert.deepEqual((await family.from("business_details").select("*")).data, []);
      assert.deepEqual((await family.from("lesson_prices").select("*")).data, []);
      assert.ok((await family.from("lesson_prices").insert({ from_day: "2031-01-01", price_pence: 1 })).error);
    }
    await hazel.from("business_details").update({ account_number: "99999999" }).eq("id", true);
    assert.notEqual((await tutor.from("business_details").select("account_number").single()).data.account_number, "99999999");
  } finally {
    await tutor.from("invoices").update({ status: "draft" }).eq("id", invoice.id);
    await tutor.from("invoices").delete().eq("id", invoice.id);
  }
});

test("data protection tools and unreleased test comments are the tutor's alone", async () => {
  const tutor = await signedIn("tutor@sample.example");
  const hazel = await signedIn("hazel.oakley@sample.example");
  for (const table of ["portal_settings", "data_actions", "test_comment_drafts"]) {
    assert.deepEqual((await hazel.from(table).select("*")).data, [], `${table} is not readable by a family`);
  }
  await hazel.from("portal_settings").update({ keep_leavers_months: 1 }).eq("id", true);
  assert.notEqual((await tutor.from("portal_settings").select("keep_leavers_months").single()).data.keep_leavers_months, 1);
  assert.ok((await hazel.from("data_actions").insert({ action: "delete", detail: "x" })).error);
  // The log can be added to by the tutor, but never changed or removed, even by her login.
  const { data: entry } = await tutor.from("data_actions").insert({ action: "export", detail: "Security test entry" }).select("id").single();
  await tutor.from("data_actions").update({ detail: "changed" }).eq("id", entry.id);
  await tutor.from("data_actions").delete().eq("id", entry.id);
  assert.equal((await tutor.from("data_actions").select("detail").eq("id", entry.id).single()).data.detail, "Security test entry");

  // A sitting cannot carry a comment until its result is released, so a family can never read one early.
  const t = await temporaryTest(tutor, { allowOnScreen: false });
  try {
    const { data: attempt } = await hazel.from("test_attempts").insert({ assignment_id: t.assignmentId, test_id: t.testId, student_id: t.studentId, mode: "paper", minutes: 10 }).select("id").single();
    assert.ok((await tutor.from("test_attempts").update({ feedback: "Not released yet" }).eq("id", attempt.id)).error, "the database refuses a comment on an unreleased sitting");
    assert.equal((await tutor.from("test_comment_drafts").insert({ attempt_id: attempt.id, comment: "Draft thoughts" })).error, null);
    assert.deepEqual((await hazel.from("test_comment_drafts").select("comment").eq("attempt_id", attempt.id)).data, []);
    assert.equal((await hazel.from("test_attempts").select("feedback").eq("id", attempt.id).single()).data.feedback, null);
  } finally {
    await t.remove();
  }
});
