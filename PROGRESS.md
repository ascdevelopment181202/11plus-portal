# Progress log (newest first)

## 2 Dec 2026: Day 3, Schedule. IN PROGRESS
Being built in Ayush's own chat session this morning. If you are the scheduled daily run and you
see this note, do NOT start day 3 or day 4: do nothing today except tell Ayush you found this note.

## 1 Dec 2026: Day 2, Students. DONE

Built
- Students screen now has two lists, Current and Ex-students, each with a count, plus "Add a student".
- Add a student: name, school year, groups (tick existing or type a new one), private notes, up to
  two parents (name, email for sign-in only, mobile for notices), and an optional username for the
  child's own login. Logins are created at the same time.
- Sign-in details are shown to the tutor once, with a "Copy to send" button that copies a ready
  note for WhatsApp or text. Passwords are never stored in readable form and never emailed.
- Student page: status, year, groups, parents with contact details, the child's own login, and a
  "what this student has been sent" section that later days fill in.
- From the student page: edit details, add or remove a parent, edit a parent's name and mobile,
  make a new password for a parent or child, give or remove the child's login.
- Mark as left (asks first): the student moves to Ex-students and the family's access stops at
  once. Bring back restores it. Details are kept.
- A parent who already has a login (brother or sister) is linked to the new student, not duplicated.
- Database: profiles gain email and phone; students gain left_at and notes; new groups and
  student_groups tables with tutor-only rules
  (`supabase/migrations/20261201000001_students_profiles_groups.sql`).
- New tutor-only server function `manage-logins` (`supabase/functions/manage-logins`), deployed to
  Supabase. It is the only place administrator rights are used. It refuses anyone who is not the
  tutor, and can never reset or remove the tutor's own login.
- Fix: the menu highlight now works on pages whose address is not known in advance.

Checks run
- Type check, lint, production build: pass.
- Security rules test: 10 of 10 pass. New: families cannot see groups or other parents' contact
  details; only the tutor can create, reset or remove logins; a new child login works and sees
  only that child; a reset password replaces the old one.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop: the whole
  life of a student (add with parent and child login, both sign in and see only that student, new
  password, mark as left and the parent loses access, bring back, edit, remove parent). The test
  tidies up everything it creates.
- Moving between tutor sections: 68 to 179 ms.
- Supabase security advisor: no database findings (same account-level note as day 1).
- Screenshots reviewed at both sizes.

Notes for later days
- The framework keeps the screen just left in the background, so tests must look at visible
  content only (see `seen()` in tests/e2e.mjs).
- Not built today, by design: deleting a student for good (day 13, with the data protection
  tools), and the import of her real student list (week 3).
- Vercel preview still not set up.

Needed from Ayush: unchanged (video hosting decision; who pays per-message charges; leaked
password protection setting).
Needed from the client: her choice of text or WhatsApp; how invoices should be numbered; how many
different videos she has and their total size.

## 30 Nov 2026: Day 1, Foundations. DONE

Built
- Project set up: Next.js 16 (App Router, Cache Components), TypeScript, Tailwind 4, Supabase.
- Design system: colour and type tokens, button, page header, empty state, loading skeletons.
- Sign-in screen. Parents use their email; children use a plain username (no email address needed).
  Clear error message, show or hide password, details kept after a failed attempt.
- Three roles (tutor, parent, student) with the right home screen for each.
- Tutor frame with only the allowed menu: Students, Schedule, Assignments, Videos, Mock tests, Invoices,
  Settings. No Overview, Progress, Updates or issue badge.
- Family home screen for parents and children, readable on a phone.
- Database: profiles, students, student_parents, with row-level security on all three
  (`supabase/migrations/20261130000001_foundations.sql`). Ex-students (status "left") are already
  excluded from family access at the database level.
- Sample families seeded (made-up names): one tutor, three parents, two child logins, four students
  including one ex-student. They share one demo password, kept out of the repo.

Checks run
- Type check, lint, production build: pass.
- Security rules test (`npm run test:security`): 7 of 7 pass. Covers signed-out visitors, tutor, parent,
  parent of two, parent of an ex-student, child, and a parent trying to promote themselves or change data.
- Browser walkthrough (`npm run test:e2e`) at 1440x900 and 390x844: pass. No console errors, no failed
  requests, no sideways scrolling. Moving between tutor sections took 75 to 167 ms after the redesign.
- Supabase security advisor: no database findings. One account-level note, see below.
- Screenshots reviewed at both sizes.

Design revision (same day)
- Ayush asked for a glass look. Rebuilt the visual layer: colour-field backdrop, frosted glass panels,
  icons in the menu, initials avatars, floating bottom menu on phones. All checks rerun and passing.
- Second pass the same day ("make it 10x better"): split sign-in screen on larger screens, student
  cards with parent names and a search box, counts, preview sketches in each empty section, coloured
  tiles on the family home, grain over the backdrop. The backdrop is deliberately still: animating it
  made every glass panel re-blur and slowed screen changes.
- If styles ever look stale after a CSS change, delete the `.next` folder and build again.

Not done / notes
- Vercel preview not set up yet (repo was created late in the day). Do this at the start of day 2.
- The tutor's Students screen is a plain list for now. Full profiles are day 2.

Needed from Ayush
- Supabase advisor suggests turning on "leaked password protection" in Auth settings. It is a setting
  change, and may need a paid plan, so it has been left for Ayush to decide.

Client replies received 30 Nov (details in PLAN.md, "Client decisions so far")
- BCC confirmed. Notifications by WhatsApp or text, not email. No files to migrate, only a student
  and parent list. Excel schedule, rates and sample invoice promised for the morning of 1 Dec.

- New request: a message board where she picks which students get each message. Added to day 4.

- New request: a central resource library (upload once, assign many times) for worksheets and
  videos. Agreed and folded into days 5 to 8. See PLAN.md, "Resource library".

Needed from Ayush
- Decide where videos are stored (portal storage on a paid plan, or a dedicated private video host).
- Decide who pays per-message charges for text and WhatsApp, and set up the provider before day 4.

Received from the client 30 Nov (evening)
- Sample monthly schedule sheet and sample invoice. Layouts are written up in PLAN.md. The schedule is
  a MONTH grid (dates across, hour slots down), so day 3 builds that, not a week grid.

Still needed from the client
- Choice of text or WhatsApp; the invoice questions in PLAN.md; student and parent list (week 3).
