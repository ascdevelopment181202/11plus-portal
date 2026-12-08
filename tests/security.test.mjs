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
