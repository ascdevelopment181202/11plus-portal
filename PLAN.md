# Plan

Client: Maithili, 11+ by Maithili (https://www.11plusbymaithili.co.uk/). About 34 students, all under 10.
Built by ASC Development, one area per day from Mon 30 Nov 2026, with a daily progress report to the client.

## Commercial model

Monthly subscription: ASC hosts, maintains and updates the portal after go-live. The client's request for
documentation, source code and handover is agreed in full: system and technical documentation, a written
guide to each feature, the complete source code, database structure and integrations, administrator
access, and a complete handover on completion. Code and documentation are written to be taken over by
someone else.

## Requirements (from her written document)

- No Overview, Progress or Updates tabs. No red "issue" badge.
- Switching between screens must feel instant.
- Schedule in the same format as her Excel sheet, no recurring appointments, each parent notified
  individually for every lesson.
- Videos (must-have): a record under each student of every video sent; in-portal viewing only; not
  downloadable or forwardable; leavers lose access; trailing silence trimmed automatically.
- Assignments (must-have): several files at once to one student or a group; parents download and print;
  optional online completion; reliable delivery with a record per family.
- Repeated assignments: one upload, set for N days at a chosen frequency.
- Ex-students separate from current students, with access off.
- Mock tests and timed assessments: own questions, answers and mark schemes, time limit, assign to
  individuals or groups, timed sitting, review.
- Monthly invoices generated from next month's schedule.
- GDPR: children's data secure, never shared, never used for marketing.
- Documentation, ownership and handover as above.

## Quality bar

Far better than the portal it replaces. Designed screens with empty, loading and error states; fewest
clicks for the tutor's common jobs; works well on phones with wording a 9 year old can follow; fast with a
year of data; every send recorded per family; accessible; typed, readable, tested code.

## Design

Frosted glass over a soft field of colour (direction set by Ayush on 30 Nov). Translucent, blurred panels
for the menu, cards and bars; deep ink text; one green for actions and the current menu item. Rules:
- Glass is used on a few large layers only, never stacked, because blur is costly to draw.
- Panel opacity stays high enough for text to pass contrast over any part of the backdrop.
- Solid fallbacks for browsers without backdrop blur, and for people who ask for reduced transparency
  or more contrast.
- One typeface, Plus Jakarta Sans, self-hosted (no requests to font services). Icons from lucide-react.
- No third-party glass library: the effect is about 40 lines of CSS in `src/app/globals.css`, which keeps
  dependencies low and the code easy to hand over.

## Build order

| Day | Planned | Area |
|---|---|---|
| 1 | 30 Nov | Foundations: sign-in, roles, security rules, fast menu, sample families |
| 2 | 1 Dec | Students: profiles, parents, groups, ex-students separate with access off |
| 3 | 2 Dec | Schedule: Excel-style grid, single lessons, spreadsheet import |
| 4 | 3 Dec | Messages to chosen students, and lesson notifications per parent, each with a sent log |
| 5 | 4 Dec | Resource library for worksheets (upload once, folders, search) and assigning to individuals or groups; download and print |
| 6 | 5 Dec | Repeated assignments from the library, delivery record |
| 7 | 6 Dec | Videos in the library: bulk upload, assign to students or groups, per-student record, in-portal player |
| 8 | 7 Dec | Video protection and trailing-silence trimming |
| 9 | 8 Dec | Mock tests, tutor side |
| 10 | 9 Dec | Mock tests, student side |
| 11 | 10 Dec | Online assignments with feedback |
| 12 | 11 Dec | Invoices from the schedule |
| 13 | 12 Dec | Data protection pack, security review, speed pass |
| 14 | 13 Dec | Documentation and handover pack, full walkthrough |
| After | 14 to 20 Dec | Client review, fixes, polish. Real data moved by Ayush with the client. |

## Client decisions so far

- 13 Dec: no build ran on 10, 11 or 12 Dec. The daily run could not write to the code repo, so nothing it
  did was kept, although two database changes it made stayed applied (the hand-in tables on 10 Dec and
  security review fixes on 13 Dec). On Sun 13 Dec, at Ayush's instruction ("just finish it"), days 11 to
  14 were all built in one session on top of that database. The build is therefore complete on its
  planned final date. See PROGRESS.md for 13 Dec.
- 13 Dec: invoices are for parents only. A child's own login does not see them, because they carry the
  tutor's bank details.
- 13 Dec: invoice numbers run YYYYMM-NN (202701-01) until she says how she wants them, and can be
  edited on any draft.

- 30 Nov: "Blank CC" was a typo for BCC. One send reaches many families and no family sees the others.
- 30 Nov: lesson notifications must NOT go by email. She wants WhatsApp or text message. Day 4 therefore
  builds a notification queue and log with text message and WhatsApp as the channels, each behind a
  clearly marked switch that stays off until Ayush has set up the provider and agreed the per-message
  cost with her. WhatsApp needs an approved business account and approved message wording, so text
  message is expected first. Parents' mobile numbers are needed on the parent record (day 2).
- 30 Nov: there are no files, worksheets or videos on her current portal; they are on her hard drive.
  Moving across in week 3 is only a list of students and parents (name, year, current or left, parent
  name, parent mobile, parent email for sign-in only). She uploads worksheets and videos herself.
- (Superseded on 3 Dec, see below.) Email addresses are used for parent sign-in only, never for notifications.
- 3 Dec: she has now CHOSEN EMAIL for lesson notices, which reverses her 30 Nov answer. Email is the main
  route. Text message and WhatsApp stay in the portal as optional extras, switched off. Automatic email
  needs a sending service and DNS records on her domain (set up by Ayush), so its switch is also off for
  now. Until then each notice has "Open in email", which opens her own email with the address, subject
  and wording filled in, and "I have sent this" to record it. Parents' email addresses therefore matter
  for notices as well as sign-in.
- 9 Dec (her emails of 8 and 9 Dec): mock tests are PAPER FIRST. Exams are pen and paper and she does not
  want children on computers unsupervised. Paper is the default; she can switch on on-screen sitting per
  test, and families can still choose paper then. Parents will not type answers in: the child writes on
  a printed answer sheet (not necessarily multiple choice) and the parent only uploads a photo. Part one
  (built day 10): the photo comes to her to mark. Part two (after launch, to be scoped): automatic
  reading of the photo, with parents and students able to correct misreads; longer answers go to her.
- 8 Dec: days 8 and 9 were both built on Tue 8 Dec at Ayush's instruction, to catch up. The build is back
  on the ORIGINAL dates in the table above (day 10 = Wed 9 Dec ... day 14 = Sun 13 Dec). The note below
  about everything moving by one day no longer applies.
- 7 Dec: no build ran on Sun 6 Dec, so day 7 was built on Mon 7 Dec. Every remaining day moves by one:
  day 8 = Tue 8 Dec, 9 = Wed 9, 10 = Thu 10, 11 = Fri 11, 12 = Sat 12, 13 = Sun 13, 14 = Mon 14 Dec.
  The build-order table above still shows the original dates; the day numbers and contents are unchanged.
- 5 Dec: she asked to be able to add more files and videos to the library whenever she needs, as she
  keeps creating new questions and materials. This is how the library already works: there is no limit
  on the number of items and files can be added at any time, many at once. The same must hold for
  videos on day 7 (add at any time, many at once, no fixed total). Storage size is a hosting matter,
  not a portal limit: see the video hosting decision.
- 3 Dec: she asked for the schedule to read like a normal calendar: 9am at the top, running down in clock
  order to the 8pm slot, the same for every day. Done on day 4. The spreadsheet import still reads her
  own sheet layout (evenings first), so nothing changes for her files.
- 30 Nov: NEW REQUEST, a message board where she can pick and choose which students receive each
  message (her current portal's board sends to everyone). Agreed. Built on day 4 together with lesson
  notifications, because both are "write once, choose recipients, record who received it". Scope:
  a "Messages" item is added to the tutor menu (this is the one agreed addition to the menu list);
  she writes a message and chooses recipients as individual students, a group, or everyone; each
  family sees only messages sent to its own child, on the family home screen, newest first, with
  unread marked; she sees for each message exactly who it went to and who has opened it. Families
  cannot see other recipients (same BCC rule). Replies from parents are out of scope unless she asks.

## Resource library (requested by her on 30 Nov, agreed)

Today she uploads the same worksheet or video separately for every student (24 students, 400 or more
videos each). She wants one central library: upload each item ONCE, then assign it as often as needed.
This is now the foundation for days 5 to 8, not an extra:
- One library holding worksheets, homework, videos and other resources.
- Organised in folders or categories, with labels for topic and year group.
- Search by name, topic, year group or category; and from a student's page, see everything that
  student has been given.
- Assign any item to one student, several students or a group, without uploading again. An
  assignment or a video "send" is a link between a library item and a student, with its own
  delivery and opened record. The file is stored once.
- Add more at any time. Bulk upload many files in one go, with progress, and an upload that can
  resume if the connection drops (essential for several hundred videos).
- Removing a student's access (leaver) never touches the library item.
Revised days: 5 = library for documents plus assigning to individuals or groups, download and print;
6 = repeated assignments and delivery records; 7 = videos in the same library, assigning, the
per-student "videos sent" record, in-portal player; 8 = video protection and silence trimming.

Video hosting, OPEN DECISION FOR AYUSH (do not choose or pay for a service in a daily run):
- YouTube is not suitable: unlisted links can be forwarded to anyone, private videos need each
  viewer to have an invited Google account, and neither gives per-student access that ends when a
  student leaves.
- Option A: the portal's own file storage. Simplest, one system, short-lived private links. The
  current plan's storage is far too small for hundreds of videos, so it needs a paid plan, and
  large files play less smoothly on phones because there is no adaptive streaming.
- Option B: a dedicated private video host with signed playback, integrated into the portal.
  Smoother playback and built for this, at a usage-based cost, and one more company that
  processes her data (to be listed in the data protection pack).
- Her answer (2 Dec): about 400 videos now, each 1 to 3.5 minutes, and she keeps adding more. That
  is roughly 400 to 1,400 minutes of video, about 900 minutes (15 hours) at the midpoint. Total
  file size is still unknown.
- Prices checked on 2 Dec 2026 (US dollars, from each provider's own pricing pages):
  - Supabase: the free plan has 1 GB of file storage and a 50 MB limit per file, so it cannot hold
    the videos. Pro is 25 dollars a month and includes 100 GB of file storage and 250 GB of
    egress. Free projects are also paused after a week without activity, and daily backups come
    with Pro, so Pro is needed before go-live whatever is decided about video.
  - Cloudflare Stream: 5 dollars per 1,000 minutes stored and 1 dollar per 1,000 minutes
    delivered, encoding included, file size irrelevant.
  - Bunny Stream: storage 0.01 dollars per GB (Frankfurt), delivery 0.01 dollars per GB in Europe,
    standard encoding and token authentication included, 1 dollar monthly minimum.
- Recommendation given to Ayush: Supabase Pro for the portal itself, plus a dedicated video host
  (Bunny Stream first choice: EU-based, cheapest, signed playback). Waiting for his decision.
Build the video code behind one small storage interface (upload, get a short-lived playback link,
delete) so the host can be swapped without touching the screens. Until Ayush decides, days 7 and 8
are built and tested against the portal's own storage with a handful of small sample clips.

## Daily report format (set by Ayush on 30 Nov)

Each day's Gmail draft to the client carries ONE attachment: a single PDF report with everything in
it, in the black and white ASC style. It covers what was built and what it means for her, where each
requirement stands, how it was tested, screenshots of that day's screens on a computer and on a phone
(inside the PDF, not as separate files), and what comes next.
From 2 Dec, at Ayush's request: do NOT include a "What I need from you" section or any questions
to the client in the daily email or the PDF. Ayush raises open questions with her himself. Address each daily draft to both of her addresses:
maithili@11plusbymaithili.co.uk and dmaithili@hotmail.com. Keep
listing them in PROGRESS.md and in the note to Ayush only.
`reports/day1_report_example.py` is the day 1 version (needs `pip install reportlab`); copy and adapt
it each day. Use JPEG screenshots and keep the PDF under 3 MB, or the draft cannot be created.
The email body is the short plain-English summary; the PDF holds the detail.

## Her schedule format (from her sample sheet, received 30 Nov)

The real file is not in this repo because it contains children's names. Its layout:
- One sheet per month. Columns are every date of the month, left to right, with the date in one header
  row and the weekday name in the row beneath. Rows are one-hour time slots, labelled in the first
  column as "16:00 - 17:00" and so on.
- Two blocks of rows: weekday evening slots (16:00 to 21:00, five rows), then a gap, then daytime slots
  (09:00 to 13:00, a "Lunch Break" row, 14:00 to 17:00) used on Saturdays, Sundays and holiday dates.
- Each cell holds one student's name, or is empty. A name followed by "?" means not yet confirmed.
- One student per cell.
- A name that is STRUCK THROUGH means the lesson is not happening and the parents are not charged
  (confirmed by her on 30 Nov). In her December sheet every lesson from the 17th onward is struck
  through because she is not teaching after the 16th.
- Cells are shaded: green for slots she teaches in, blue for times she does not offer, and a few
  other tints whose meaning is not confirmed. Treat shading as "available" or "not available" only.
So a lesson has three states: confirmed, not yet confirmed ("?"), and not happening (struck through,
never charged). She changes these by hand, so each must be one click or tap to set. Also needed: mark
a date or a range of dates as "not teaching", which sets every lesson in it to not happening in one
go (her "not available after 16 December" case).
Day 3 must therefore be a MONTH grid in this shape (dates across, hour slots down, sticky first column
and header rows, sideways scroll on small screens), not a week grid. Support a "not yet confirmed" state
shown with a question mark. She does not want recurring appointments, and the sheet shows the same
students on the same weekday each week, so offer a manual "copy this week into next week" action:
that saves typing without creating anything that repeats on its own. The spreadsheet import reads a
sheet laid out exactly as above and matches names to students, listing any it cannot match.

## Her invoice format (from her sample invoice, received 30 Nov)

The real file is not in this repo (child's name, a parent's email, her bank details). Its layout:
- Top left: business name and her address. Top right: the word INVOICE.
- "Bill to": "Parents of <student name>", the school year, the parent's email. Beside it: invoice
  number and invoice date. Below that: her bank details for payment (sort code and account number).
- Lines: one per lesson, described as "11 Plus dd/mm/yyyy", with quantity 1, unit price, amount.
  Up to 15 lines. Then "Thank you!", subtotal, tax rate (0), tax, total.
- Price: a fixed 35 pounds for every lesson, the same for every student (confirmed 30 Nov). She has
  asked what happens if she raises it in September 2027: store prices as a list of "price, from
  date". A lesson is charged at the price in force on its date, so a rise applies from its start
  date and earlier invoices never change. Keep an optional per-student price as well, unused for now.
- Only lessons that go ahead are charged. Struck-through lessons never appear on an invoice.
  Unconfirmed ("?") lessons are left off until she confirms them.
- She adjusts invoices by hand, so lines can be added, removed or edited until the invoice is
  marked as sent.
Day 12 generates one invoice per student per month in this layout as a PDF, one line per scheduled
lesson. Her address and bank details are entered by her in Settings and stored in the database, never
in the code or the repo. Invoices reach parents through the portal (and the text or WhatsApp notice),
not by email.
Open question for her: how invoice numbers should run (the sample has a date in the number box).

## Her student and parent list (received 30 Nov)

The real file is held by Ayush and is not in this repo or the database. It is the list to move across
in week 3, after she has approved the portal. Layout: one row per student, about 25 students. Columns:
parents' names (one cell, sometimes two names), student first name, student surname, parent 1 email,
parent 2 email (often empty), parent 1 WhatsApp number, parent 2 WhatsApp number (often empty).
So the parent record needs: name, email (sign-in only), mobile number in international format; and a
student can have two parents, each with their own login and number. There is no school year in the
list, so year is entered later. Day 2 builds the screens for this; the import itself is week 3.

## Still needed from the client

Received: sample schedule, sample invoice, student and parent list.
Open: how invoices should be numbered. (Notices: she chose email on 3 Dec.)
