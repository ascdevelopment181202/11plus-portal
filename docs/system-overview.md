# System overview

## What it is

A private web portal for a one-to-one 11+ tutor and the families she teaches. The tutor runs
her week from it: students, the lesson schedule, messages, worksheets, videos, mock tests and
invoices. Parents and children sign in to see only what belongs to their own family.

## The parts

| Part | Technology | Where it runs | What it does |
|---|---|---|---|
| The screens | Next.js 16 (App Router, React 19, TypeScript, Tailwind 4) | Vercel, London region | Every page, form and file route |
| Sign-in | Supabase Auth | Supabase, London (eu-west-2) | Email or username and password |
| Database | Postgres (Supabase) | Supabase, London | All records, with row-level security on every table |
| Files | Supabase Storage, private buckets | Supabase, London | Worksheets, videos, photos of finished work |
| Admin tasks | One Supabase Edge Function, `manage-logins` | Supabase, London | Creating, resetting and removing logins |

There is no other server and no other service. Nothing is sent to analytics, advertising or
font providers: the typeface is bundled with the app.

## The security model, in one paragraph

The app always acts as the person who is signed in, using the public ("publishable") key and
that person's own session. It never holds a secret key. What a person may read or change is
decided inside the database by row-level security rules: the tutor can see everything, a
family can see only rows that belong to its own current child, and a visitor who is not
signed in can see nothing. So even a mistake in a screen cannot show one family another
family's data, because the database would not hand it over. The one thing that needs
administrator rights (logins) runs in an Edge Function, where the secret key is supplied by
Supabase and never leaves it. See [database.md](database.md) for the rules table by table.

## How a request flows

1. `src/proxy.ts` runs first on every request. It refreshes the session cookie and sends
   anyone who is not signed in to `/login`. This is a convenience, not the protection.
2. The page (a Server Component) calls `requireRole()` from `src/lib/auth.ts`, which sends a
   person with the wrong role to their own home screen.
3. The page reads data through small functions in `src/lib/*.ts`. Each uses
   `createClient()` from `src/lib/supabase/server.ts`, which carries the person's session, so
   the database rules apply.
4. Changes are made by Server Actions (`actions.ts` beside the screen that uses them). Each
   action checks the role again, validates what was typed, writes through the same client,
   and refreshes the affected screens.
5. Files are never linked directly. Routes under `src/app/files/` and
   `src/app/invoices/` check who is asking, then either hand over a private link that lasts
   one minute (worksheets, photos) or pass the bytes through themselves (videos, invoice PDFs).

## Where things are in the code

```
src/app/
  login/                 sign-in
  home/                  everything a parent or child sees
    work/[id]/           handing a worksheet back
    tests/[id]/          sitting a mock test (on paper or on screen)
    invoices/[id]/       an invoice (parents only)
    watch/[id]/          the video player
  tutor/                 everything the tutor sees; one folder per menu item
    students/  schedule/  messages/  assignments/  videos/  mock-tests/  invoices/  settings/
  files/                 private file routes (worksheets, videos, photos)
  invoices/[id]/pdf/     an invoice as a PDF
src/components/          shared building blocks (Button, Avatar, EmptyState, InvoiceSheet ...)
src/lib/                 data access and helpers, one file per area
supabase/migrations/     every database change, in order
supabase/functions/      the Edge Function
tests/                   security rules test, browser walkthrough, speed check
docs/                    this pack
```

Conventions used throughout:

- **Server first.** Pages are Server Components. A file starts with `"use client"` only when
  it needs to react to typing or clicking.
- **One file per area in `src/lib`.** Screens do not query the database directly.
- **Actions return plain-English messages.** `{ error }` or `{ notice }`, shown in place.
- **Forms keep what was typed** when something is refused.
- **Dates** are plain `YYYY-MM-DD` text for calendar days (`src/lib/dates.ts`), always UK time.
- **Money** is whole pence (`src/lib/money.ts`).
- **Comments explain why**, in plain English, for the next person.

## Design

Frosted glass over a soft field of colour, one green for actions, Plus Jakarta Sans, icons
from lucide-react. The whole look is a handful of tokens and about 40 lines of CSS in
`src/app/globals.css` (`.glass`, `.glass-strong`, `.field`, `.skeleton`, `.lift`). There is
no component library to keep up to date. Rules: a few large glass layers per screen, never
glass on glass; documents (invoices, test papers) are plain white. Every screen is checked at
1440 x 900 and 390 x 844.

## Speed

Menu changes feel instant because the frame of each screen is static and prefetched; only the
data streams in. With a year of data for 50 students (2,800 lessons, 4,900 pieces of work,
100 messages to everyone, 600 invoices) moving between sections took about half a second and
full page loads about one second (measured 13 Dec 2026 with `tests/speed.mjs`). Two things
keep it that way: long lists show a recent window with a link to the rest, and counts are
done in the database.

## Known limits and decisions still open

- **Video hosting.** Videos are built and tested against Supabase Storage with small sample
  clips. The free plan caps a file at 50 MB and 1 GB in total, so real use needs either the
  paid plan or a dedicated private video host. The video code sits behind one small storage
  interface so the host can be swapped. See PLAN.md, "Video hosting".
- **Lesson notices by email.** The queue, wording and log are built. Automatic sending is
  behind a switch that is off until a sending service and DNS records are set up. Until then
  each notice has "Open in email" and "I have sent this".
- **Invoice numbers** run `YYYYMM-NN` (for example 202701-03) and can be edited on a draft.
  The client has not yet said how she wants them to run.
- **Invoice PDFs** use the built-in PDF typeface, which covers Western European letters. A
  name with other letters prints with "?" in the PDF; the on-screen invoice is unaffected.
- **Automatic marking of photographed answer sheets** is a possible second phase, not built.
- **Filming a screen** with another device cannot be prevented by any website. Videos cannot
  be downloaded, linked or opened outside a signed-in session, and access ends when a student
  leaves.
