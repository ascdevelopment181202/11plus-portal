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
| 4 | 3 Dec | Lesson notifications per parent, with sent log |
| 5 | 4 Dec | Assignments: multi-file upload to individuals or groups, download and print |
| 6 | 5 Dec | Repeated assignments, delivery record, worksheet library |
| 7 | 6 Dec | Videos: upload, per-student record, in-portal player |
| 8 | 7 Dec | Video protection and trailing-silence trimming |
| 9 | 8 Dec | Mock tests, tutor side |
| 10 | 9 Dec | Mock tests, student side |
| 11 | 10 Dec | Online assignments with feedback |
| 12 | 11 Dec | Invoices from the schedule |
| 13 | 12 Dec | Data protection pack, security review, speed pass |
| 14 | 13 Dec | Documentation and handover pack, full walkthrough |
| After | 14 to 20 Dec | Client review, fixes, polish. Real data moved by Ayush with the client. |

## Client decisions so far

- 30 Nov: "Blank CC" was a typo for BCC. One send reaches many families and no family sees the others.
- 30 Nov: lesson notifications must NOT go by email. She wants WhatsApp or text message. Day 4 therefore
  builds a notification queue and log with text message and WhatsApp as the channels, each behind a
  clearly marked switch that stays off until Ayush has set up the provider and agreed the per-message
  cost with her. WhatsApp needs an approved business account and approved message wording, so text
  message is expected first. Parents' mobile numbers are needed on the parent record (day 2).
- 30 Nov: there are no files, worksheets or videos on her current portal; they are on her hard drive.
  Moving across in week 3 is only a list of students and parents (name, year, current or left, parent
  name, parent mobile, parent email for sign-in only). She uploads worksheets and videos herself.
- Email addresses are used for parent sign-in only, never for notifications.

## Daily report format (set by Ayush on 30 Nov)

Each day's Gmail draft to the client carries three attachments:
1. A supplementary PDF report in the black and white ASC style: what was built and what it means for
   her, where each requirement stands, how it was tested, screenshots, what comes next, what is needed
   from her. `reports/day1_report_example.py` is the day 1 version (needs `pip install reportlab`);
   copy and adapt it each day.
2. A sheet of that day's screens on a computer.
3. A sheet of that day's screens on a phone.
Save screenshots as JPEG and keep the three attachments under 3 MB in total, or the draft cannot be
created. The email body is the short plain-English summary; the PDF holds the detail.

## Still needed from the client

Arriving 1 Dec (she said tomorrow morning): her Excel schedule; lesson rates and a sample invoice.
Open: her choice between text message and WhatsApp; the student and parent list (week 3).
