# Data map

What personal data the portal holds, about whom, why, where, who can see it and for how
long. This is the record a data controller is expected to keep. The tutor is the data
controller. ASC Development, Supabase and Vercel are processors (see
[data-processors.md](data-processors.md)).

All data is stored in Supabase, London region. Nothing is stored in the Vercel app, in the
browser beyond the sign-in cookie, or in the code repository.

| Data | About | Why it is held | Where (table or bucket) | Who can see it | Kept until |
|---|---|---|---|---|---|
| Name, school year, current or left, date left | Child | To teach and organise | `students` | Tutor; own family | Deleted with the family's records |
| Tutor's private notes | Child | Lesson planning | `students.notes` | Tutor only on screen. Included in a copy of the family's data | Same |
| Name, email, mobile | Parent | Sign-in and contact | `profiles`, and Supabase Auth | Tutor; that parent | Deleted with the family's records, unless they have another child here |
| Password | Parent, child | Sign-in | Supabase Auth, stored only as a one-way hash | Nobody. Not even the tutor can read it | With the login |
| Username | Child (optional) | Own sign-in without an email | Supabase Auth, `profiles` | Tutor; that child | With the login |
| Lesson dates, times and status | Child | Timetable, invoices | `lessons` | Tutor; own family | With the family's records |
| Messages and who opened them | Family | Communication; proof of delivery | `messages`, `message_recipients`, `message_reads` | Tutor; own family (own copy only) | Links removed with the family's records |
| Lesson notices | Parent | Reminders; proof of sending | `lesson_notices` | Tutor | With the family's records |
| Work given, opened or watched | Child, parent | Teaching; proof of delivery | `assignments`, `assignment_opens` | Tutor; own family | With the family's records |
| Work handed in: typed answers and photos of the child's written work | Child | Marking | `work_submissions`, `work_uploads`, bucket `work-uploads` | Tutor; own family | With the family's records (files too) |
| Marks and feedback | Child | Teaching | `work_feedback` | Tutor; own family once returned | With the family's records |
| Mock test sittings, answers, photos of answer sheets, marks, results | Child | Assessment | `test_attempts`, `test_responses`, `test_uploads`, `test_marks`, bucket `test-uploads` | Tutor; own family (marks and answers once released) | With the family's records (files too) |
| Invoices | Parent, child's name | Payment; legal business records | `invoices`, `invoice_lines` | Tutor; that child's parents once sent | With the family's records. **Download a copy first if the invoices must be kept for tax** |
| Log of data copies and deletions | Tutor's actions. A deletion entry does not name the child | Accountability | `data_actions` | Tutor | Kept |

## Special points

- **No special category data** (health, ethnicity, religion and so on) is asked for or
  needed. The free-text boxes (notes, messages, feedback) should not be used for it.
- **Photos** are of written work only. Families are asked for a photo of the page.
- **No tracking.** There are no analytics, advertising or third-party cookies. The only
  cookie is the sign-in session.
- **Data stays in the UK.** Database, files and the app all run in London. Supabase and
  Vercel are US companies, so their standard data protection terms (which cover any access
  from outside the UK) apply: see data-processors.md.

## Retention, as built

- A leaver's access ends at once. Their records stay, hidden from the family.
- Settings holds "keep an ex-student's records for N months" (12 to start with). After that
  the family is listed in Settings for the tutor to review and delete.
- **Nothing is deleted automatically.** Deleting is one deliberate action per family, only
  for an ex-student, confirmed by typing the child's name. It removes every row above and
  the stored photos, and the logins.

## Answering a request from a parent

| They ask | What to do in the portal |
|---|---|
| "What do you hold about us?" | Student's page, "This family's records", "See everything held". Print it or save it as a PDF and send it within one month |
| "Please correct this" | Edit it on the student's page |
| "Please delete everything" | Mark the student as left, download a copy if invoices must be kept, then "Delete all records for good" |

## If something goes wrong

If personal data is lost, sent to the wrong person or seen by someone who should not see
it: tell ASC Development at once, write down what happened and when, and consider whether
the ICO must be told (within 72 hours if there is a risk to the people affected) and whether
the families should be told. ico.org.uk has a self-assessment tool for this.
