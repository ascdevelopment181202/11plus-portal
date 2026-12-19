# Testing

## The checks

Run all five before every release. All must pass.

```bash
npm run typecheck        # the code is consistent with itself
npm run lint             # code style and common mistakes
npm run build            # a production build
npm run test:security    # the database rules, tested as each kind of person
npm run test:e2e         # the full walkthrough in a real browser (run after build)
```

The last two sign in as the sample families, so they need the sample accounts' password in
a file called `.env.test.local` (never committed):

```
DEMO_PASSWORD=<the current demo password>
```

Set a fresh one whenever you like with one statement in the Supabase SQL editor:

```sql
update auth.users
set encrypted_password = extensions.crypt('<new password>', extensions.gen_salt('bf'))
where email like '%@sample.example' or email like '%@portal-login.invalid';
```

Both tests need Google Chrome at `/usr/bin/google-chrome` (change the path at the top of
`tests/e2e.mjs` on another system). They run against the real Supabase project using the
sample families only, and tidy up after themselves. Run `node tests/seed-library.mjs` once on
a new project to add the sample worksheets and videos.

One thing the checks leave behind on purpose: each run adds a few lines to the record of
copies and deletions, because that record cannot be changed or removed through the portal,
which is exactly what the test proves. On the sample project this is harmless. Clear it once
before go-live (see the go-live checklist in `deployment.md`).

## What the security test proves (`tests/security.test.mjs`)

28 tests that sign in as the tutor, two different parents, the parent of an ex-student and a
child, and try both the allowed and the forbidden. Among them:

- A visitor sees nothing. A parent sees only their own child. An ex-student's parent sees
  nothing at all, including files and videos, from the moment the student is marked as left.
- A parent cannot make themselves a tutor or change any record.
- Messages, work, videos, tests and invoices are visible only to the family they belong to.
- Work that has not reached its date is invisible: the entry, the worksheet and the file.
- Test questions appear only on starting, answers and marks only on release, and the clock
  for an on-screen sitting is enforced by the database.
- Handing work in: only for work that was asked for back; photos are private; nothing can be
  changed after handing in; feedback is hidden until returned.
- Invoices: a draft is hidden; a sent invoice is read-only for the family and its lines are
  fixed even for the tutor until she reopens it; a child's own login sees no invoices; bank
  details and prices are never readable by a family.
- The data log cannot be changed or removed, even by the tutor's login.

## What the walkthrough covers (`tests/e2e.mjs`)

It drives the real screens at 1440 x 900 and 390 x 844, as the tutor, as a parent, as a
second parent who must not see the first family, as the parent of an ex-student, and as a
child. It fails on any browser error, failed request or sideways scrolling. End to end it:

1. Signs in, checks the menu is exactly the eight agreed items and that none of the removed
   tabs or the "issue" badge appear anywhere, and times every menu change.
2. **Students:** adds a student with a parent and a child login, signs in as each, marks the
   student as left and checks access has gone, brings them back, removes them.
3. **Schedule:** adds, changes and crosses out lessons, marks dates as not teaching, copies a
   week, imports a spreadsheet.
4. **Messages:** sends to chosen students, checks only they see it and that opening is
   recorded, takes it back; prepares lesson notices and checks nothing sends by itself.
5. **Assignments:** uploads to the library, gives two worksheets, checks the right family
   can open the file and the wrong one cannot, sets up a repeat, takes work back.
6. **Handing in:** asks for a worksheet back, hands it in on a phone with a photo and typed
   answers, checks another family cannot reach it, marks it, checks the family sees nothing
   until it is returned, asks for it again.
7. **Videos:** adds one, gives it, plays it in the protected player, checks there is no link
   to copy and that another family cannot play it.
8. **Mock tests:** writes a test, gives it, sits it on paper with an uploaded answer sheet,
   marks from the photo, releases; then on screen with the server's clock.
9. **Invoices:** prepares a month from the schedule and checks the sums, edits a draft,
   fetches the PDF, sends it, checks only that family's parents can open it, marks it paid,
   reopens it, changes the price from a date, sends all.
10. **Data protection:** opens and downloads a family's whole record, checks nobody else
    can, sees the retention reminder, deletes an ex-student by typing the name and checks the
    record, the login and the files are gone.

Screenshots of every screen are written to `tests/screens/` (not committed) for review.

## Speed check (`tests/speed.mjs`)

Times every screen. To test with a year of data for 50 students, run `tests/speed-seed.sql`
in the SQL editor of a test project, then `npm run build && node tests/speed.mjs`, then
`tests/speed-clean.sql`. Every row the seed makes is named "Loadtest". Results on
13 Dec 2026: menu changes about half a second, full page loads about one second.
