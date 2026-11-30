# Progress log (newest first)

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
