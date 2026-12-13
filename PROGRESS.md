# Progress log (newest first)

## 13 Dec 2026, evening: the tutor menu could take over the screen on a computer. FIXED.

Reported by Ayush with a screenshot of the live site: on his MacBook the menu filled about three
quarters of the width on the right, and every screen was squashed into a narrow strip on the left,
with names clipped mid-word.

What it was. The tutor frame is a two column grid, and it relied on having exactly two children in
the right order: menu first, page second. Anything that inserts an element at the top of the page
pushes that order along by one, so the menu lands in the wide column and the page in the narrow one.
A browser extension injecting an element is enough, and Ayush's Chrome has several. Reproduced
exactly: with the old structure, one injected element gives menu x=322 w=938, page x=0 w=305, which
matches his screenshot.

Why no test caught it. The walkthrough ran at 1440x900 with a clean browser, where the order happens
to be right, and it only checked for sideways scrolling, which this does not cause.

Fixed. The menu and the page are each pinned to their own column and to row 1 (lg:col-start-1 and
lg:col-start-2), so placement no longer depends on child order or on how many children there are.
The phone brand bar now sits inside the page column rather than being a third grid child, so it
cannot take a cell either. Nothing about the look changes.

Checked. Menu left, narrower than the page, page filling the rest, at 1024, 1280, 1440 and 1680,
each tested both clean and with an element injected into the page. That check is now part of the
walkthrough, so it cannot come back. Type check, lint, build, 28 of 28 security tests and the full
walkthrough all pass.

Note for whoever pushes this: the live site is still day 10 code, so it has this layout bug, and it
also now has a real fault, because the day 13 database change refuses a mock test comment on a
sitting whose result is not released, which day 10 code writes when she presses "Save, do not
release". Both go away the moment days 11 to 14 are pushed.

## 13 Dec 2026: Days 11, 12, 13 and 14 in one session. DONE. The build is complete.

Why four days at once: no build was kept on 10, 11 or 12 Dec, because the daily run could not write to
the code repo. On 13 Dec the scheduled run stopped for the same reason and reported it. Ayush then said
"just finish it", so days 11 to 14 were built in that one session. Two database changes from the lost
runs were already applied (the hand-in tables, 10 Dec; security review fixes, 13 Dec, 01:08). Their
exact SQL was recovered from the database's own migration record and is now in supabase/migrations, and
the code was written to fit them.

IMPORTANT, STILL TRUE AT THE END OF THE SESSION: this work is committed locally but could not be pushed
from the session. See "Needed from Ayush".

### Day 11: handing worksheets back, marking and feedback (paper first)

Built
- Giving a worksheet now asks "Do you want it handed back to you?": No (the default), Yes as a photo,
  or Yes as a photo or typed. Videos are never handed back.
- Family: a "To hand in" label and a "Hand it in" button on the worksheet. The hand-in page
  (/home/work/<assignment>) has three steps: print it and do it by hand, add a photo of each finished
  page (JPG, PNG, HEIC, WebP or PDF, 15 MB each, straight to private storage), hand in. Where the tutor
  allowed typing there is a box that saves on leaving it and survives closing the page. Nothing can be
  changed after handing in.
- Tutor: a third tab on Assignments, "To mark", with a count. "Waiting for you" (oldest first) and
  "Marked and returned". The marking screen (/tutor/assignments/work/<submission>) shows the photo and
  typed answers beside a mark (optional, "5 out of 6") and written feedback. "Save, do not return yet"
  keeps it private; "Return to the family" shows it. "Take the feedback back" hides it again. "Ask
  <child> to do it again" removes the feedback and reopens the work, keeping their photos and typing.
- "Given to students" and each student's page show where each hand-in has got to, with a link to mark.
- Taking a worksheet back now removes any photos handed in for it from storage as well.
- Database (supabase/migrations/20261210000001_work_hand_in.sql): assignments.hand_in and allow_typed;
  work_submissions, work_uploads, work_feedback (kept apart so a family is shown nothing until it is
  returned); hand_in_work() and reopen_work(); private bucket work-uploads.

### Day 12: invoices

Built
- Invoices opens on next month. It shows who has lessons and no invoice yet, and warns about lessons
  still marked with a question mark (left off until confirmed). "Prepare invoices for <month>" makes a
  draft for every student with lessons going ahead: one line per lesson, "11 Plus dd/mm/yyyy", at the
  price in force on that date. Crossed-out lessons are never charged. Pressing again never duplicates:
  it brings drafts up to date and keeps lines added by hand.
- One invoice (/tutor/invoices/<id>): shown in the layout of her own invoice (her details, INVOICE,
  bill to "Parents of <child>" with year and email, number and date, bank details, lines, Thank you,
  subtotal, tax rate 0, tax, total). On a draft she can change the number and date, edit or remove a
  line, and add a line (a discount is a minus price). Send to the family, Mark as paid, Not paid after
  all, Reopen to change it, Delete this draft. "Send all N drafts to families" on the month screen.
- A sent invoice is fixed: the database refuses any change to its lines until she reopens it.
- PDF (/invoices/<id>/pdf): a real A4 PDF in the same layout, made on the server with pdf-lib (the one
  new dependency; no outside service). Open or download.
- Families: parents see "Invoices for <child>'s lessons" on the home screen with the month, total and
  To pay or Paid, and an invoice page with "Save as a PDF". A child's own login sees no invoices.
- Settings is now real: "On your invoices" (name, address, account name, sort code, account number, a
  line about paying) and "Price of a lesson" with "Change the price from a date". A lesson is charged
  at the price in force on its date. An optional per-student price exists in the database
  (students.price_pence) and is honoured, but has no screen yet, as planned.
- Invoice numbers run YYYYMM-NN (202701-01) and are editable. The bill-to and business details are
  copied onto each invoice, and refreshed at the moment of sending, so a sent invoice never changes.
- Database: 20261213000002_invoices.sql (business_details, lesson_prices, invoices, invoice_lines,
  sample January 2027 lessons and obviously made-up sample business details) and
  20261213000003_invoices_parents_only.sql.

### Day 13: data protection, security review, speed

Built
- Student page, "This family's records": "See everything held" (one printable page: child, parents,
  lessons, messages, notices, work, tests, invoices), "Download as a data file" (JSON), and for an
  ex-student "Delete all records for good", which needs the child's name typed. Deleting removes the
  record and everything attached, the uploaded photos, and the logins (a parent with another child here
  keeps theirs). A current student cannot be deleted.
- Settings, "Keeping and deleting records": months to keep an ex-student's records (12 to start), the
  list of families now past that time, and a log of every copy given and every deletion. Nothing is
  deleted automatically. A deletion is logged without the child's name. The log cannot be edited.
- docs/privacy-notice-draft.md, docs/data-map.md, docs/data-processors.md.
- Security review of every rule (query in the note below): every table has row-level security; nothing
  is granted to visitors; every rule is for signed-in people only; no public bucket; all definer
  functions pin their search path; the only things a family can write are the eleven expected ones,
  each covered by a test.
- FOUND AND FIXED in the review: the tutor's overall comment on a mock test was saved on the sitting
  while she was still marking, and a family can read its own sitting, so the comment could in principle
  have been read through the database before release (the screens never showed it). Unreleased comments
  now live in test_comment_drafts (tutor only) and the database refuses a comment on an unreleased
  sitting (20261213000005_test_comment_drafts.sql).
- Speed pass with a year of data for 50 students (2,800 lessons, 4,908 pieces of work, 100 messages to
  everyone, 600 invoices; seeded, measured, removed). Before: Assignments 1.5 s, Messages 1.0 s, Videos
  0.9 s by the menu. Fixed: each tab fetches only what it shows; counts are done in the database
  (count_sends); "Given to students" shows the last eight weeks plus anything to come, with "Show
  everything from the start"; the messages list no longer fetches every family once per recipient.
  After: every menu change about 0.4 to 0.5 s, full page loads about 1.0 s. Also fixed: the old query
  asked for 3,000 rows but the database returns 1,000 at most, so a long history would have been cut
  short without warning; it is now read in pages.
- tests/speed.mjs, tests/speed-seed.sql and tests/speed-clean.sql are kept so the check can be repeated.

### Day 14: documentation and handover pack

Written, in /docs (start at docs/README.md): system-overview.md, feature-guide.md, database.md,
deployment.md (with the go-live checklist), admin-access.md (what access exists and where, no secrets),
testing.md, migration-plan.md, handover.md, and the three data protection documents from day 13.

Checks run (all at the end of the session, on the finished code)
- Type check, lint, production build: pass.
- Security rules test: 28 of 28 pass (3 new: handing work in; invoices; data protection tools and
  unreleased comments).
- Full end to end walkthrough at 1440x900 and 390x844: pass, no browser errors, no sideways scrolling.
  New walkthroughs: handing in and marking (with a second family refused), invoices (sums checked:
  Rowan 4 lessons 140.00, Willow 3 going ahead 105.00, Ash 3 with 1 crossed out 105.00; then a price of
  40 from 15 Jan gives Ash 115.00), and the data tools (export, retention, delete by typed name).
  Tutor menu changes: 115 to 196 ms on a computer, 99 to 182 ms on a phone.
- Fixed in the walkthrough itself: it used a fixed "finish by" date (11 Dec) that had passed, so it
  failed from 12 Dec whatever the code did. The date is now always five days ahead.
- Supabase security advisor: 3 warnings that the hand-in functions run with definer rights (intended:
  each checks the caller first), and the leaked password setting (below). Performance advisor: notes
  only (unused indexes on empty tables; two rules per action on six tables, kept for readability).
- Screenshots of the new screens reviewed at both sizes; three things tidied (button wrapping on
  phones, the mark boxes, the draft line editor).

Not done / notes
- No per-student price screen (the database supports it).
- Invoice PDFs use the built-in PDF typeface: a name with letters outside Western European prints "?"
  in the PDF only. Embed a full font if that ever matters.
- Invoices are not announced by a lesson-style notice; they appear on the family's home screen.
- The data export is one JSON file and one printable page. Uploaded photos are counted in it, not
  bundled with it.
- Hosted deployment not checked: nothing could be pushed, so Vercel still serves day 10.
- From 14 Dec: polish and fixes only, from FEEDBACK.md or notes here. Do not move real data.

Needed from Ayush
- PUSH THE CODE. The session could not write to GitHub. The commits (days 11 to 14) were handed over as
  a git bundle. Until they are on main, the database is ahead of the hosted site.
- Fix the scheduled task's repo access (add the repo with push in a new chat and recreate the task), or
  pause the task: the build is complete.
- THE REPO IS STILL PUBLIC: it was cloned without signing in on 13 Dec. Set it to private.
- Tell the client the build is complete and whether anything about the dates needs saying.
- Unchanged: video hosting decision; email sending service for notices; an address the client can
  open; Supabase paid plan before go-live; leaked password protection setting.
Needed from the client
- How invoice numbers should run. Her real business and bank details go into Settings by her own hand
  at go-live. Review of the privacy notice draft.

## 9 Dec 2026: Day 10, sitting mock tests, marking and results. DONE. Paper first.

Changed from the original plan at the client's direction (8 and 9 Dec): the real exams are pen and
paper and she does not want ten year olds on a computer unsupervised. So paper is the default way to
sit a mock test. On-screen sitting is a per-test option she can switch on, and even then the family
can still choose paper.

Built
- Family home: "<child>'s mock tests" with To do, Started, Handed in, Marked, and the score once released.
- Test page (/home/tests/<assignment>): "Start on paper" always; "Start on screen instead" only when the
  tutor has ticked "Also allow sitting on screen" on that test. The questions open only on starting.
- On paper: four steps. Print the test paper and the answer sheet (both printable pages, the sheet has
  one numbered box per answer and the child's name already on it), the child writes answers by hand,
  the parent uploads a photo of each page (JPG, PNG, HEIC, WebP or PDF, 15 MB each, straight to private
  storage), then hands in. Parents never type answers. Nothing can be changed after handing in.
- On screen (when allowed): the clock is the server's, starts on pressing start, cannot be paused, and
  survives closing the page. Every answer saves as it is given. Hands itself in when time is up.
  Multiple choice and short answers are marked automatically on handing in; written answers wait for her.
- Marking (/tutor/mock-tests/attempt/<id>): the photo of the answer sheet beside each question with the
  correct answer and marking notes; one press per question (0 to the full marks), an optional note per
  question, an overall comment. "Save, do not release" keeps it private; "Release the result" needs
  every question marked. A released result can be taken back. "Let this student sit it again" removes
  the sitting, photos and marks.
- Mock tests list shows "N handed in, to mark"; each test's "Given to" list shows where every student is.
- Result for the family: score, her comment, then question by question: right or wrong, the correct
  answer, her marking notes and her note. Answers are visible only after release.

Rules enforced in the database (supabase/migrations/20261209000001_test_sittings.sql)
- Questions readable by a family only once their child's sitting has started; answers only once the
  result is released; marks hidden until released, including automatic ones.
- A family can start only a test given to their own child, on screen only if allowed, and cannot give
  themselves more time or a score. Late on-screen answers are refused by the database, not the page.
- Photos live in a private bucket (test-uploads). Only the tutor and that child's family can see them;
  nothing can be added or removed after handing in. Handing in goes through one checked function
  (hand_in_test).

Checks run
- Type check, lint, production build: pass.
- Security rules test: 25 of 25 pass (2 new, covering everything in the list above).
- Browser walkthrough at 1440x900 and 390x844: pass, including the whole paper flow (start, print pages,
  upload, hand in, mark from the photo, save without releasing, release, family result) and the
  on-screen flow (allowed by tutor, paper still offered, answers survive a reload, automatic marks,
  sit again). Screenshots reviewed.
- Fixed while testing: "All answers saved" could show while a typed answer was still waiting to be sent.

Not done / notes
- Part two, after launch and to be scoped and priced by Ayush: the portal reads the photo and marks the
  short answers itself, with parents and students able to correct a misread and every correction kept
  beside the original photo; longer answers still go to her. Needs an AI provider account, a cost
  decision and a data protection review. The answer sheet's fixed, numbered boxes were designed for this.
  Worth asking her for 10 to 20 real, anonymised completed sheets to measure accuracy.
- Question pictures (for non-verbal reasoning) are still not built.
- She can print a test from the preview; a tutor-side printable answer sheet before any sitting exists
  is not built (the family prints it).
- Day 11 (online assignments) should follow the same paper-first approach.
- Hosted deployment still not checked since day 3.

## 8 Dec 2026: Days 8 and 9 together (catch-up). DONE. Back on the original dates.

Ayush asked for two days in one run to recover the day lost on 6 Dec. Day 10 is Wed 9 Dec, as in the
original plan, and the build finishes Sun 13 Dec.

### Day 8: video protection and silence trimming

Built
- No link to pass on. A video is no longer handed to the browser as a storage link. /files/<id>
  fetches it from private storage and passes it through piece by piece (range requests), checking the
  signed-in person and the database rules on every piece. The only address a family ever sees is the
  portal's own, which works only while signed in as someone the video was given to.
- The portal's own player (src/components/protected-player.tsx): its own play, seek, sound and full
  screen controls, so the browser's controls and their download or save options are never shown.
  Right-click is off on the player. Picture-in-picture and casting are off.
- The viewer's name and the date are shown over the picture and move every few seconds. Full screen
  puts the whole player full screen, not just the picture, so the name stays on.
- Silence at the end: when a video is added, the browser measures where the sound ends (before upload).
  If the last 1.5 seconds or more are silent, the player stops when the sound ends, and the shorter
  length is what is shown everywhere. The upload list says so, the library row says "silence trimmed",
  and "Stop when the sound ends" can be unticked per video in Edit.
- Leavers: confirmed by test that moving a student to ex-students stops their videos, worksheets,
  assignments and messages at once, and that they come back if the student returns.

Honest limits
- The stored file is not cut; playback stops early. A determined person can still film the screen with
  another device: the name on screen is the deterrent for that, and nothing can prevent it.
- On an iPhone, Safari cannot put a whole player full screen, so the full screen button is not shown
  there and the video plays in the page.
- Passing video through the website uses the website's bandwidth. Fine for short videos; a video host
  with signed playback replaces it when chosen (same /files route).

### Day 9: mock tests, tutor side

Built
- Mock tests section: list of tests with Draft or Ready, number of questions, marks, minutes, and how
  many students have it. "Write a new test" opens the editor.
- Editor: title, time allowed, instructions; any number of questions of three kinds: multiple choice
  (2 to 6 choices, tick the correct one), short answer (list of accepted answers; capitals and extra
  spaces ignored), written answer (marked by her). Marks per question, explanation or marking notes
  per question, move up or down, copy, remove. A running total of questions, marks and minutes.
- A draft can be saved half-finished. "Save and mark as ready" is offered only when the test is
  complete, and the screen lists exactly what is missing. A ready test cannot be saved incomplete.
  Leaving with unsaved changes warns first.
- Preview: "As the student sees it" (no answers) and "With answers" (correct choices, accepted answers,
  marking notes).
- Give to students: the same pick-and-choose list, an "open from" date, a "sit by" date and a note. A
  test is sat once, so a student who already has it is left alone and she is told.
- Under each test: who has it, since when, "Not started", and take back. Make a copy (a separate
  draft). Delete (asks first).
- Database: mock_tests, test_questions, test_answer_keys (answers kept in their own table),
  test_assignments (migrations 20261208000002 and 000003 with a sample test and a sample draft).
  Families can see that a test given to their child exists (title, minutes), and NOTHING inside it:
  questions open only when a timed sitting starts and answers only after it is handed in (day 10).

Not yet (day 10): the student sitting the test against the clock, automatic marking, her marking of
written answers, results and review. Question pictures (needed for non-verbal reasoning) are also
planned for day 10.

Checks run
- Type check, lint, production build: pass.
- Security rules test: 23 of 23 pass. New: ex-student cut-off and return; families cannot read test
  questions or answers by any route, cannot see drafts or tests not given to them, cannot write tests
  or give themselves one.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop: video with a
  silent ending is detected (sound ends just after 8 s of 12), the player shows the shorter length and
  stops there, own controls only, the viewer's name is on the picture, right-click blocked, a piece of
  video comes from the portal's own address with no redirect, signed-out and other families refused;
  write a test with all three question kinds, the not-ready checks, reorder, save, stored answers
  checked, preview with and without answers, give to one then two students, the family sees the test
  exists but no questions or answers, copy, delete.
- Supabase security advisor: no database findings (same account-level note as before).
- Screenshots reviewed at both sizes. Fixed while reviewing: the question type box filled the whole
  row in the editor.

Needed from Ayush: video hosting decision and account; sending service for email notices; repo to
private; client access to the hosted link; leaked password setting.
Needed from the client: how invoices should be numbered.

## 7 Dec 2026: Day 7, videos in the library. DONE (one day later than planned)

No build ran on Sun 6 Dec. Day 7 was built on Mon 7 Dec, so every remaining day moves by one and the
build finishes on Mon 14 Dec instead of Sun 13 Dec.

Built
- Videos is now a full section with the same two lists as Assignments: "Library" and "Given to
  students". It is the same library and the same code, for items of kind 'video'
  (src/app/tutor/assignments/section.tsx, used by both sections).
- Add many videos in one go, at any time, with a progress bar each: MP4, MOV or WebM. The length of
  each video is read in the browser before upload and shown everywhere. Title, folder, topic and year
  as for worksheets. Folders are shared between worksheets and videos.
- Play any video in the library in a pop-up player.
- Give videos to students exactly as worksheets: everyone, a group or any mix, a note, a date, start
  later, or repeat. Reminder if a student already has it. The give screen and the record screen live
  under /tutor/videos too, so the Videos menu item stays lit.
- Families: each child's card lists their videos with New on unwatched ones and a Watch button. Watch
  opens the portal's own player page (/home/watch/<id>). There is no download button, the player's
  download control is switched off, and a request for a download is ignored for videos.
- Record: "Given to students" shows who has watched each video and when; each student's page lists
  "Videos given to <name>" with watched or not; each video has its own page listing everyone who has
  had it.
- Playback goes through /files/<id>, which checks the person and the database rules on every
  request and then redirects to a private link (20 minutes for a video, 1 minute for a worksheet).
- "Next lesson" on the family home no longer shows a lesson earlier today that has already finished.
- Database: library_items.duration_seconds; private storage bucket "videos" with its own rules
  (migration 20261207000001). Three made-up sample clips and two sample sends are added by
  `node tests/seed-library.mjs`.

Limits to know
- Videos sit in the portal's own storage for now, because no video host has been chosen. That means a
  50 MB limit per video and 1 GB in total on the current plan, no adaptive streaming, and the stored
  file is played as uploaded. This proves every screen and rule but cannot hold her 400 videos.
  The storage sits behind KINDS[kind].bucket in src/lib/files.ts and the /files route, so a host can
  be swapped in without touching the screens.
- Day 8 hardening is NOT done yet: no watermark, no right-click block, links last 20 minutes, no
  silence trimming.

Checks run
- Type check, lint, production build: pass.
- Security rules test: 21 of 21 pass. New: a video plays only for the family it was given to; not for
  another family, an ex-student's family or a signed-out visitor; families cannot add or remove videos.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop: upload an MP4
  and reject a PDF, length read as 9 s, stored size, type and length checked, worksheets unaffected,
  the tutor's player loads the video, give it to one student from the Videos section, the parent on a
  phone-sized screen sees it as New and the video really plays, a download request is not honoured,
  another family cannot play it or open its page, the tutor sees "Watched by" in three places, take it
  back (stops playing at once), remove it (stored file gone).
- Supabase security advisor: not re-run (will run on day 8 with the hardening).
- Screenshots reviewed at both sizes.

Test notes
- The lesson notices check now accepts 2 or 3 notices, because the walkthrough's own "tomorrow"
  lesson falls inside its dates on some days.

Needed from Ayush: video hosting decision and account (now blocking real use of videos); sending
service for email notices; repo to private; client access to the hosted link; leaked password setting.
Needed from the client: how invoices should be numbered.

## 5 Dec 2026: Day 6, repeated assignments and the delivery record. DONE

Built
- Give it again: when giving work, "Give it again" offers Just this once, Every day, Every 2 days,
  Every week, Every 2 weeks, with how many times in all (2 to 30). The form shows the exact dates
  before she presses the button. The file is still stored once.
- Give it from: work can start today or on a later date. Families see it only from that date.
- How it works: every repeat is written straight away as its own entry with the date it appears, and
  the database rule hides an entry from the family until that date. Nothing runs on a timer, so
  nothing can fail to fire. Each repeat gets the same number of days to finish as the first.
- "Given to students": a repeat is one entry, labelled for example "Repeats every day, 3 times, 5 Dec
  to 7 Dec", showing what has arrived, who opened each one, and what is still to come. "Stop the
  repeat" cancels the ones still to come and leaves what families already have.
- Families see each one arrive on its date, labelled "2 of 7" and so on.
- Delivery record per worksheet: from the library, "Given to N students: see who" opens a page listing
  every student who has had that worksheet, how many times, the dates, and whether it was opened.
- Reminder before giving something twice: on the give screen, ticking a student who already has one of
  the chosen worksheets shows a note saying so, with the date. It is a reminder and does not block.
- A student's page shows repeats still to come as "Arrives 6 Dec, not visible to the family yet".
- Client request recorded (5 Dec): she must be able to add files and videos to the library at any
  time. Already true for worksheets; carried into the day 7 video work. See PLAN.md.
- Database: assignments gained available_on, occurrence, occurrences, repeat_days; the family rule now
  also requires the date to have arrived (migration 20261205000001).

Checks run
- Type check, lint, production build: pass.
- Security rules test: 20 of 20 pass. New: a repeat that has not arrived is invisible to the family
  (the entry, the worksheet and the stored file); it appears once its date arrives; a family cannot
  bring a date forward.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop: a repeat needs
  at least 2 times; give one worksheet every day 3 times (3 entries with the right dates); the parent
  sees only today's, marked 1 of 3; the tutor sees the repeat with 2 still to come; stop the repeat
  (only the first remains); the per-worksheet record lists the right students; the already-given
  reminder appears for the right student only.
- Supabase security advisor: not re-run today (no new tables or storage rules).
- Screenshots reviewed.

Notes for later days
- The schedule's "tomorrow" lesson for Rowan from the walkthrough moves each day; ignore it.
- Day 7 (videos): same library and assignments, kind = 'video'. Needs the hosting decision; until
  then build against the portal's own storage with small sample clips behind a swappable interface.
  Videos must also be addable at any time, many at once (client request 5 Dec).

Needed from Ayush: video hosting decision (day 7 is tomorrow); sending service for email notices; repo
to private; client access to the hosted link; leaked password protection setting.
Needed from the client: how invoices should be numbered.

## 4 Dec 2026: Day 5, the worksheet library and giving work to students. DONE

Built
- Assignments now has two lists: "Library" and "Given to students".
- Library: add many files in one go (drop them in or choose them), with a progress bar per file. Each
  gets a title (suggested from the file name, editable), and the batch gets a folder (pick one or type
  a new one), an optional topic and year group. PDF, Word, Excel, PowerPoint, pictures and text files,
  up to 25 MB each. Files go straight from the browser into private storage (signed one-off upload
  address), so nothing large passes through the website.
- Finding things: search across name, folder, topic, year and file name; folder buttons with counts.
- Each library item shows how many students it has been given to. Edit title, folder, topic or year
  without touching the file. Remove from the library asks first and says how many students lose it.
  Empty folders tidy themselves away.
- Giving work: tick one or many worksheets, press "Give to students", then the same pick-and-choose
  list as messages (Everyone, a group, any mix). Optional note and "to finish by" date. Nothing is
  copied: an assignment is a link to the one stored file.
- "Given to students": each send is one card (what, to whom, when, due date, how many opened). Open it
  to see per student and per worksheet who opened it and when. Take one back, or the whole send.
- Families: each child's card on the home screen lists their worksheets, newest first, with New on
  unopened ones, the note and due date, and two buttons: "Open to read or print" and "Download".
- A student's page lists every worksheet given to them and whether it was opened.
- Files have no public address. /files/<id> checks the person and the database rules, records the
  open, then redirects to a private link that lasts one minute.
- The student tick list is now one shared component (src/components/student-picker.tsx) used by
  messages and assignments.
- Database: library_folders, library_items, assignments, assignment_opens, a private storage bucket
  "library", and storage rules (migration 20261204000001). Six made-up sample worksheets and two
  sample sends are added by `node tests/seed-library.mjs` (safe to run again).

Checks run
- Type check, lint, production build: pass.
- Security rules test: 19 of 19 pass. New: a family sees only work given to its own child and nothing
  else in the library, not even the folders; a stored file opens only for the family it was given to
  and stops the moment it is taken back; a family cannot upload, replace or delete files, give itself
  work, change the library, or mark another family's work as opened; a signed-out visitor gets nothing.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop: search and
  folder filter, upload a PDF and reject an .exe, the stored size and type are read back from storage,
  edit the title, tutor opens the file, give two worksheets to one student (nobody ticked is refused,
  note kept), the parent on a phone-sized screen sees both as New and receives the real PDF, download
  comes as an attachment, another family and a signed-out visitor are refused at the exact address,
  the tutor sees "Opened by", take one back (family loses it at once, library keeps it), take the rest
  back, remove the file (gone from storage too).
- Speed from the test machine: Assignments title in 0.12 to 0.2 s, lists follow.
- Supabase security advisor: no database findings (same account-level note as before).
- Screenshots reviewed at both sizes. Fixed while reviewing: the library ran off the side of a phone
  screen (folder buttons), now scrolls within its own row.

Notes for later days
- Day 6 (repeated assignments, delivery record): the per-send record and per-student record exist
  already. Still to do: give the same worksheet again on a repeat (for example every week), a clear
  view per worksheet of everyone who has had it, and warning before giving something a student
  already has.
- Day 7 videos use the same library tables (kind = 'video') and the same assignments. Video files
  need the bigger upload limit and resumable uploads, so they must NOT reuse the 25 MB bucket rule.
- Storage on the free plan is 1 GB in total. Fine for worksheets, not for videos (see PLAN.md).

Needed from Ayush: sending service for email notices; video hosting decision; repo to private; client
access to the hosted link; leaked password protection setting.
Needed from the client: how invoices should be numbered.

## 3 Dec 2026: Day 4, Messages and lesson notices. DONE

Built
- New "Messages" item in the tutor menu (the one agreed addition), with two lists: Sent messages and
  Lesson notices.
- Write a message: title, message, and a tick list of current students. Shortcut buttons tick
  Everyone or a whole group (English, Maths); any mix can then be ticked or unticked by hand. The send
  button says how many students it will go to. A mistake (no title, nobody ticked) keeps what was typed.
- Each family sees only messages sent to its own child, on the home screen, newest first, with "New"
  on unopened ones. Nobody can see who else received a message. A parent with two children sees which
  child each message is for.
- Opening a message records who opened it and when. The tutor sees, per message, exactly who it went
  to and who has opened it, and a bar on the list ("Opened by 1 of 3").
- "Take this message back" (asks first) removes it from every family's screen.
- A student's page now shows how many messages they have been sent and when the latest was.
- Lesson notices: choose dates and press "Prepare notices". One short note is written per parent per
  lesson: a reminder (going ahead), a request to confirm (question mark), or "not going ahead, you
  will not be charged" (crossed out). Pressing twice never duplicates. Every notice stays in a record
  showing waiting or sent, with the time.
- CHANGE ON THE DAY: the client chose EMAIL for notices (was: no email). Email is now the main route,
  with text message and WhatsApp as optional extras. All three automatic switches are shown and are
  OFF; the tutor cannot turn them on. Until a sending service is set up, each notice has "Open in
  email" (her own email opens with address, subject and wording filled in), "Open in WhatsApp",
  "Copy wording" and "I have sent this".
- CHANGE ON THE DAY: the schedule grid now runs in clock order, 9am at the top down to the 8pm slot,
  the same for every day (she found evenings-first confusing at weekends). Her usual hours are still
  tinted. The spreadsheet import is unchanged and still reads her sheet layout.
- Database: messages, message_recipients, message_reads, lesson_notices, notice_channels, all with
  row-level security (migrations 20261203000001 and 20261203000002). Two sample messages added.

Checks run
- Type check, lint, production build: pass.
- Security rules test: 16 of 16 pass. New: a family sees only messages sent to its own child and only
  its own child's recipient row; cannot see when another family opened a message; cannot send, change
  or remove a message, add itself to one, or mark a message it cannot read; the parent of an
  ex-student sees none; notices and switches are tutor-only and the tutor cannot switch sending on.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop: send with
  nobody ticked (clear message, typing kept), Everyone on and off, send to one student, that parent
  sees it as New on a phone-sized screen and opens it, another family does not see it, the tutor sees
  "Opened by", take it back; prepare notices for two dates, prepare again (nothing duplicated), email
  and WhatsApp links carry the right address and wording, mark one as sent, remove one.
- Speed from the test machine: Messages title in 0.10 to 0.17 s, lists follow.
- Supabase security advisor: no database findings (same account-level note as before).
- Screenshots reviewed at both sizes. Fixed while reviewing: a long open message overflowed a phone
  screen; the tutor layout could be pushed wide by the schedule table.

Notes for later days
- Automatic email needs: a sending service account (Ayush to create), DNS records on her domain so
  mail arrives from her address, then a small send function and the switch turned on. The queue, the
  wording and the sent record are already in place.
- The e2e test must not be started while an old test server is still running on port 3111
  (pkill -f next-server first), or it serves stale files.
- Replies from parents to messages are out of scope unless she asks.

Needed from Ayush: sending service for email notices (and whether to keep text/WhatsApp as paid
extras); video hosting decision; repo to private; client access to the hosted link; leaked password
protection setting.
Needed from the client: how invoices should be numbered.

## 2 Dec 2026: Day 3, Schedule. DONE

Built
- Schedule screen in her spreadsheet's layout: every date of the month across the top with the
  weekday beneath, one-hour slots down the side, evenings (16:00 to 21:00) first, then the daytime
  block (09:00 to 17:00 with the lunch break). The time column and date row stay in view while
  scrolling. Her usual hours are tinted (evenings on weekdays, daytime at weekends) but any slot
  can be used. Opens at today's column. Month switcher with previous, next and "This month".
- One student per slot. Press a slot to choose the student and say whether the lesson is going
  ahead, not confirmed (shown with a "?"), or not happening (crossed out, never charged). Press a
  filled slot to change or remove it. First names are shown, as on her sheet.
- Mark dates as not teaching: a run of dates is marked and every lesson on them is crossed out in
  one go. "Teaching again" removes the mark and puts those lessons back exactly as they were.
- Copy a week into the next one: a one-off copy when she presses the button. Nothing repeats by
  itself. Filled slots and not-teaching dates are left alone.
- Bring in a spreadsheet: reads an Excel file laid out like hers (dates across, times down, a name
  per cell, "?" and struck-through names understood), matches names to current students, never
  overwrites a filled slot, and lists any names it could not match.
- Families: the home screen shows each child's next lesson, with "(to be confirmed)" where needed.
  The student page shows the next lesson and how many are coming up.
- Database: lessons (one per date and hour, with status) and not_teaching_days, with the usual
  rules: the tutor manages all, a family reads only its own child's lessons
  (`supabase/migrations/20261202000001_schedule_lessons.sql`). Sample lessons for December 2026.
- Speed work: each person's profile is remembered on the server for a minute (saves a database
  round trip per screen); the schedule title and month switcher appear at once and the grid
  follows; the spreadsheet reader is only loaded when a sheet is brought in.
- Fix: the three schedule tools keep their dates and week after a button is pressed.

Checks run
- Type check, lint, production build: pass.
- Security rules test: 13 of 13 pass. New: a family sees only its own child's lessons and cannot
  add, change or remove lessons or not-teaching dates; the parent of an ex-student sees no
  lessons; two lessons cannot share a slot; 13:00 is not a slot.
- Browser walkthrough at 1440x900 and 390x844: pass, no console errors. New on desktop, in an empty
  month (March 2031): add a lesson (a student must be chosen), set it to not confirmed, not
  happening and going ahead again, copy a week (and copy again: nothing duplicated), mark two
  dates as not teaching and undo, bring in a spreadsheet with a "?" name, a crossed-out name, an
  unknown name and a clash, remove a lesson, change month. A parent's home shows the next lesson.
- Speed, measured from the test machine, which is a long way from the London database (about
  0.15 to 0.2 s per database round trip): schedule title appears in 0.10 to 0.16 s and the grid in
  about 0.45 s; Students fills in 0.23 to 0.45 s; sections without data yet, 0.07 to 0.23 s.
  These should be faster once hosted next to the database.
- Supabase security advisor: no database findings (same account-level note as before).
- Screenshots reviewed at both sizes.

Notes for later days
- Lessons are stored as a UK date and a start hour (9 to 20, not 13). Invoices (day 12) charge only
  status = confirmed; "unconfirmed" and "cancelled" are left off.
- Follow-up polish: give the Students screen the same "title first, list follows" treatment.
- Hosting: Vercel project "11plus-portal" created on 2 Dec and linked to this repo, with the two
  public settings from .env.example. It runs in London (vercel.json), next to the database. Every
  push to main deploys. The vercel.app addresses are behind Vercel sign-in (the team default), so
  the client cannot open them yet: that needs Ayush to add a custom domain or change the setting.
- The repo is PUBLIC on GitHub. It holds no secrets and no real children's details, but it does
  hold the client's name, email address and project plan. Ayush to make it private.

Needed from Ayush: unchanged (video hosting decision; who pays per-message charges before day 4's
notices can be switched on; leaked password protection setting).
Needed from the client: her choice of text or WhatsApp; how invoices should be numbered; how many
different videos she has and their total size.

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
