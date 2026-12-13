# Services that process the data

The companies and people who handle families' personal data on the tutor's behalf. Review
this list whenever a service is added or changed, and name each one in the privacy notice.

## In use

| Who | What they do | What data they handle | Where it is held | Agreement to have in place |
|---|---|---|---|---|
| **Supabase** (Supabase Inc.) | Database, sign-in, file storage, the one server function | All of it | London (AWS eu-west-2) | Supabase's Data Processing Addendum, accepted on the account that owns the project. It includes the terms needed for a US company handling UK data |
| **Vercel** (Vercel Inc.) | Runs the portal's screens and passes requests to Supabase | Data passes through as pages are built; nothing is stored. Request logs hold addresses visited and IP addresses for a short time | London (lhr1) | Vercel's Data Processing Addendum, accepted on the account |
| **GitHub** (GitHub Inc.) | Holds the source code | No personal data. The repo contains only made-up sample families | Not applicable | None needed, provided no real data is ever committed |
| **ASC Development** (Ayush Chavan) | Built and maintains the portal; holds administrator access to Supabase and Vercel | Can reach all of it for maintenance | Does not copy it anywhere | A written agreement between the tutor and ASC covering confidentiality, acting only on her instructions, and what happens to the data at the end |

## Not connected yet

Each of these becomes a processor on the day it is switched on. Add it to the table above
and to the privacy notice before then.

| Service | For | Data it would handle |
|---|---|---|
| An email sending service | Automatic lesson notices | Parents' email addresses, the child's first name, lesson date and time |
| A text message or WhatsApp provider | Optional notices by text | Parents' mobile numbers and the same wording |
| A dedicated video host | Smoother video | The videos themselves (the tutor's teaching material) and, depending on the host, viewing logs. No family data need be sent if playback is signed by the portal |
| An AI service to read photographed answer sheets | A possible second phase of mock tests | Photos of children's handwritten answers. This would need a data protection impact assessment first |

## Not used at all

No analytics, advertising, tracking, social media, font or map services. The typeface is
served by the portal itself.

## Things to confirm at go-live

- [ ] The Data Processing Addendum is accepted on the Supabase and Vercel accounts that will
      hold real data.
- [ ] The agreement between the tutor and ASC Development is signed.
- [ ] The list of people with Supabase dashboard access is written down (see
      [admin-access.md](admin-access.md)).
- [ ] The tutor is registered with the ICO.
