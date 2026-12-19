# Deployment

## What is deployed today

- **Database, sign-in, files:** Supabase project `11plus-portal` (id `eyktmsjxhkekttkcpzbx`),
  London, in the organisation "ASC Development & Co". It holds sample families only.
- **Screens:** Vercel project `11plus-portal`, London region (`vercel.json`), linked to the
  GitHub repo `ascdevelopment181202/11plus-portal`. Every push to `main` deploys.
- **Code:** that GitHub repo.

## Running it on your own computer

```bash
npm install
cp .env.example .env.local      # the public project address and publishable key
npm run dev                     # http://localhost:3000
```

Node 22 or later. The two values in `.env.local` are public by design: they identify the
project and carry no rights of their own. There is no secret to set.

## Releasing a change

1. Make the change. If it touches the database, add a new file in `supabase/migrations/`
   named `YYYYMMDDNNNNNN_what_it_does.sql`. Never edit a migration that has been applied.
2. Run the checks in [testing.md](testing.md).
3. Apply the migration to the Supabase project (dashboard SQL editor, or `supabase db push`
   with the Supabase CLI linked to the project).
4. If `supabase/functions/manage-logins` changed, deploy it:
   `supabase functions deploy manage-logins`.
5. Push to `main`. Vercel builds and deploys in about a minute.

Apply the database change before the code that needs it goes live.

## Setting it up from nothing

1. **Supabase.** Create a project in the London region. Apply every file in
   `supabase/migrations/` in name order. This creates all tables, rules, storage buckets and
   the sample families. Deploy the Edge Function `manage-logins`.
2. **The first tutor login.** In Supabase, Authentication, add a user with the tutor's email
   and a password. Then add her row in the SQL editor:
   `insert into public.profiles (id, role, full_name, email) values ('<the new user id>', 'tutor', '<her name>', '<her email>');`
   Every other login is made from inside the portal.
3. **Vercel.** Import the GitHub repo. Add the two settings from `.env.example` with the new
   project's values. Deploy.
4. **Supabase Auth settings.** Set the Site URL to the portal's address. Turn off public
   sign-ups (logins are created only by the tutor).

## Go-live checklist

Before any real family is added:

- [ ] Supabase on a paid plan (the free plan pauses after a week without use and has no
      daily backups).
- [ ] Video hosting decided and connected (see PLAN.md), or the paid plan's storage accepted.
- [ ] A domain or address the client can open. The default vercel.app addresses are behind
      Vercel sign-in at present.
- [ ] The GitHub repo set to private.
- [ ] Sample data removed: the four sample students, their logins, the sample tutor login,
      the sample lessons, messages, library items, mock tests, and the sample row in
      `business_details`. Then the real tutor login created (step 2 above).
- [ ] The record of copies and deletions (Settings, "Keeping and deleting records") emptied of
      the entries the checks made ("Security test entry", "Departed Sample ..."). The log cannot
      be edited from the portal by design, so this is one statement run by an administrator in
      the Supabase SQL editor, once, before real families are added.
- [ ] The tutor has typed her real details into Settings and checked a test invoice.
- [ ] "Leaked password protection" turned on in Supabase Auth settings.
- [ ] Public sign-ups confirmed off.
- [ ] If automatic email notices are wanted: sending service account, DNS records on her
      domain, then the `email` row in `notice_channels` switched on by an administrator.
- [ ] Privacy notice reviewed by the tutor and given to families ([privacy-notice-draft.md](privacy-notice-draft.md)).
- [ ] The student and parent list moved across ([migration-plan.md](migration-plan.md)).
- [ ] The full walkthrough run once more against the live address.

## Backups and recovery

On the paid plan Supabase takes a daily backup of the database, restorable from the
dashboard. Files in storage are not part of that backup: the tutor keeps her own copies of
worksheets and videos (they come from her computer). The code is in GitHub, and the database
structure can always be rebuilt from `supabase/migrations/`.
