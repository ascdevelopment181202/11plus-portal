# Database, file storage and integrations

Postgres on Supabase, project `11plus-portal` (id `eyktmsjxhkekttkcpzbx`), London region.
Every change is a file in `supabase/migrations/`, applied in name order. To rebuild the
database from nothing, apply them all in order.

## The rule for every table

Row-level security is on for every table, and nothing is granted to visitors who are not
signed in. Two helper functions in the `private` schema (not reachable through the API) are
used by nearly every rule:

- `private.is_tutor()`: is the signed-in person the tutor?
- `private.my_student_ids()`: the current students the signed-in parent or child belongs
  to. Ex-students are excluded, which is what switches a leaver's access off everywhere.
- `private.my_children_ids()`: the same for parents only (used for invoices).

"Family" below means a parent or a child's own login, limited to their own current child.

## Tables

### People

| Table | Holds | Tutor | Family |
|---|---|---|---|
| `profiles` | One row per login: role, name, email, mobile | Read, update | Own row only |
| `students` | One row per child: name, year, current or left, notes, optional price | Everything | Read own child |
| `student_parents` | Which parent belongs to which child | Everything | Read own links |
| `groups`, `student_groups` | The tutor's groups | Everything | Nothing |

### Schedule and messages

| Table | Holds | Tutor | Family |
|---|---|---|---|
| `lessons` | One student in one hour slot on one date; confirmed, unconfirmed or cancelled | Everything | Read own child's |
| `not_teaching_days` | Dates marked as not teaching | Everything | Nothing |
| `messages`, `message_recipients` | Messages and who each went to | Everything | Read only messages sent to own child; never the other recipients |
| `message_reads` | Who opened a message and when | Read | Add and read own |
| `lesson_notices` | One notice per parent per lesson, with status | Everything | Nothing |
| `notice_channels` | The on/off switch for email, text and WhatsApp sending | Read only (switching on is an administrator step) | Nothing |

### Library, work and hand-in

| Table | Holds | Tutor | Family |
|---|---|---|---|
| `library_folders` | Folders | Everything | Nothing |
| `library_items` | One row per stored file (worksheet or video) | Everything | Read only items given to own child whose date has arrived |
| `assignments` | A link between one item and one student: date, repeat details, note, whether it is to be handed back | Everything | Read own child's once the date has arrived |
| `assignment_opens` | Who opened or watched, and when first | Read | Add and read own |
| `work_submissions` | The family's side of a hand-in: typed answers, when handed in | Read, delete | Start one for own child's work that was asked for back; change typed answers before handing in |
| `work_uploads` | Photos of finished work | Read, delete | Add and remove before handing in; read own |
| `work_feedback` | The tutor's mark, comment and when returned | Everything | Read only once returned |

Handing in goes through the function `hand_in_work(submission)`, which checks ownership and
that there is something to hand in. `reopen_work(submission)` is tutor only.

### Mock tests

| Table | Holds | Tutor | Family |
|---|---|---|---|
| `mock_tests`, `test_questions` | Tests and their questions | Everything | Questions only once own child's sitting has started |
| `test_answer_keys` | Correct answers and marking notes, kept apart from the questions | Everything | Only once the result is released |
| `test_assignments` | Which student has which test | Everything | Read own child's |
| `test_attempts` | A sitting: mode, clock start, handed in, released, score, comment | Read, update, delete | Start one for own child; read own |
| `test_responses` | Answers given on screen | Read | Write only during an on-screen sitting, within the time |
| `test_marks` | Marks per question | Everything | Only once released |
| `test_uploads` | Photos of the answer sheet | Read, delete | Add and remove before handing in |
| `test_comment_drafts` | The tutor's overall comment before release | Everything | Nothing |

`hand_in_test(attempt)` hands a sitting in and marks multiple choice and short answers.

### Invoices and settings

| Table | Holds | Tutor | Family |
|---|---|---|---|
| `business_details` | One row: the name, address and bank details printed on invoices | Everything | Nothing (they see them only as printed on their own invoice) |
| `lesson_prices` | Price of a lesson from a date | Everything | Nothing |
| `invoices` | One per student per month, with a copy of the bill-to and business details | Everything | Parents read own child's once sent; a child's own login sees none |
| `invoice_lines` | Lines, in whole pence | Change only while the invoice is a draft | Read with the invoice |
| `portal_settings` | One row: months to keep ex-students' records | Read, update | Nothing |
| `data_actions` | Log of exports and deletions | Add and read; never change or remove | Nothing |

Deleting a student removes everything that belongs to them (lessons, work, sittings,
invoices, message links) through the foreign keys.

## File storage

All buckets are private. Nothing has a public address.

| Bucket | Holds | Limit | Who can read |
|---|---|---|---|
| `library` | Worksheets | 25 MB a file | Tutor; a family only while the item is given to own child and its date has arrived |
| `videos` | Videos | 50 MB a file on the current plan | Same rule; and the app never hands out a link, it passes the video through |
| `test-uploads` | Photos of answer sheets, as `attempts/<sitting id>/...` | 15 MB | Tutor; the family whose sitting it is |
| `work-uploads` | Photos of finished worksheets, as `work/<submission id>/...` | 15 MB | Tutor; the family whose work it is |

## Functions callable through the API

| Function | Runs as | What it does |
|---|---|---|
| `hand_in_test`, `hand_in_work` | Definer, with ownership checked inside | Hand in; a family cannot set the hand-in time itself |
| `reopen_work` | Definer, tutor checked inside | Ask for work to be done again |
| `count_sends` | The caller | Counts sends for the tab badges |

The security advisor lists the three "definer" functions as a warning. That is expected:
each checks who is calling before doing anything, and each pins its search path.

## Edge Function: `manage-logins`

`supabase/functions/manage-logins/index.ts`. The only code that uses administrator rights.
It first checks, as the caller, that the caller is the tutor, then creates a parent login,
creates a child login (username only), resets a password, or removes a login. The secret key
is supplied to the function by Supabase and is not in the app, the repo or any document.

## Integrations

| Service | Used for | Status |
|---|---|---|
| Supabase (Auth, Postgres, Storage, Edge Functions) | Everything above | In use |
| Vercel | Hosting the screens | Project `11plus-portal`, London region, deploys on every push to `main` |
| Email sending service | Automatic lesson notices | Not connected. Switch is off. Needs an account and DNS records |
| Text message or WhatsApp provider | Optional extra routes for notices | Not connected. Switches are off |
| Dedicated video host | Smoother video for hundreds of videos | Not chosen. See PLAN.md |

There are no analytics, advertising, tracking or font services.
