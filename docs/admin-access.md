# Administrator access checklist

What access exists, where it lives, and who should hold it. No passwords, keys or secrets
are written here or anywhere in the repo. At handover, each line is confirmed with the
person receiving it.

| Access | Where | What it allows | Held by now | After handover |
|---|---|---|---|---|
| Tutor login to the portal | The portal's sign-in screen | Everything the tutor can do. This is the only administrator inside the portal | Sample tutor only (no real login exists yet) | The client |
| Supabase organisation "ASC Development & Co" | supabase.com | Full control of the database, sign-in and files, including the secret keys | ASC Development (Ayush) | As agreed: ASC keeps hosting under the subscription; the client is added as an owner or the project is transferred if she asks |
| Supabase secret (service role) key | Supabase dashboard, project settings | Bypasses every security rule. Used only by the Edge Function, supplied to it by Supabase | Nobody outside the dashboard. It is not in the app, the repo, Vercel or any document | Unchanged. Rotate it if anyone who had dashboard access leaves |
| Supabase publishable key | `.env.example`, Vercel settings | Identifies the project. Carries no rights without a signed-in session. Safe to be public | In the repo | Unchanged |
| Vercel project `11plus-portal` | vercel.com | Deploying the screens, the two public settings, the domain | ASC Development | As for Supabase |
| GitHub repo `ascdevelopment181202/11plus-portal` | github.com | The complete source code and its history | ASC Development | The client is given access, or a copy, at handover |
| Domain and DNS | The client's domain provider | Pointing an address at the portal; records for sending email | The client | Unchanged |
| Email sending service | Not set up | Sending lesson notices automatically | Nobody | Whoever sets it up |

## Rules that keep it safe

- Logins for parents and children are created only by the tutor, inside the portal. Public
  sign-up is off.
- A new or reset password is shown once to the tutor and never stored in readable form.
- No real child's or parent's details are to be put in the repo, in test data, or in any
  ticket or message about the system.
- Anyone given Supabase dashboard access can read all data. Keep that list as short as
  possible and write down who is on it.

## When someone with access leaves

1. Remove them from the Supabase organisation, the Vercel team and the GitHub repo.
2. Rotate the Supabase secret key (dashboard, project settings, API keys). Nothing else
   needs changing, because the key is not stored anywhere else.
3. If they knew the tutor's portal password, change it.
