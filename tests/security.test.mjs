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
