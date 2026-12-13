# Handover checklist

What was agreed in writing: complete system and technical documentation, a written guide to
how each feature works, the complete source code, the database structure and integrations,
administrator access with the relevant technical details, and a complete handover on
completion. ASC Development continues to host, maintain and update the portal under the
monthly subscription.

## What is handed over

| Agreed | Where it is | Done |
|---|---|---|
| System and technical documentation | [system-overview.md](system-overview.md), [deployment.md](deployment.md), [testing.md](testing.md) | Written |
| A written guide to every feature | [feature-guide.md](feature-guide.md) | Written |
| The complete source code | GitHub repo `ascdevelopment181202/11plus-portal`, with its full history | In the repo. Access or a copy to be given by Ayush |
| Database structure | [database.md](database.md) and `supabase/migrations/` (the structure itself, runnable) | Written |
| Integrations | [database.md](database.md), "Integrations"; [data-processors.md](data-processors.md) | Written |
| Administrator access and technical details | [admin-access.md](admin-access.md) | Written. Access itself to be given by Ayush |
| Data protection pack | [privacy-notice-draft.md](privacy-notice-draft.md), [data-map.md](data-map.md), [data-processors.md](data-processors.md) | Written. Notice to be reviewed by the client |
| Plan for moving real data | [migration-plan.md](migration-plan.md) | Written |
| Record of what was built and decided | `PROGRESS.md`, `PLAN.md` | Kept daily |

## Steps for the handover itself (done by Ayush with the client)

- [ ] Walk the client through the portal using the feature guide.
- [ ] Agree the open decisions below.
- [ ] Complete the go-live checklist in [deployment.md](deployment.md).
- [ ] Give the client her tutor login.
- [ ] Give the client access to the GitHub repo, or a copy of it, as she prefers.
- [ ] Confirm with her, line by line, the table in [admin-access.md](admin-access.md).
- [ ] Sign the agreement between her and ASC Development ([data-processors.md](data-processors.md)).
- [ ] Move the student and parent list ([migration-plan.md](migration-plan.md)).

## Decisions still open

| Decision | Whose | Why it matters |
|---|---|---|
| Where videos are stored | Ayush, with a cost for the client | The current storage cannot hold several hundred videos |
| Email sending service for automatic lesson notices | Ayush to set up; DNS on the client's domain | Until then notices are sent from her own email with one press each |
| How invoice numbers should run | The client | They run 202701-01, 202701-02 for now and can be edited |
| The address families will use | Ayush and the client | The preview address is not open to her yet |
| Supabase paid plan | Ayush | Needed before go-live for backups and to avoid pausing |
| Whether the second phase (reading photographed answer sheets automatically) is wanted | The client, to be scoped and priced | Not part of this build |

## If someone else takes the system over

Start with [system-overview.md](system-overview.md), run it locally with the steps in
[deployment.md](deployment.md), and run the checks in [testing.md](testing.md). The security
rules test is the quickest way to learn what each kind of person may and may not do. Every
database rule is written out, with a comment saying why, in `supabase/migrations/`.
