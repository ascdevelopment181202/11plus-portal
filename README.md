# 11+ Tuition Portal

The tuition portal for 11+ by Maithili, built and maintained by ASC Development.

- `PLAN.md`: what is being built, in what order, and the standard it is held to.
- `PROGRESS.md`: a dated log of what has been built and tested, newest first.
- `docs/`: the documentation and handover pack. Start with `docs/README.md`.

## How it is put together

| Part | What it does |
|---|---|
| Next.js (App Router, TypeScript) in `src/` | The screens. Hosted on Vercel. |
| Supabase (London region) | Sign-in, the database and file storage. |
| `supabase/migrations/` | Every database change, in order. |
| `tests/` | Security rules test and a browser walkthrough. |

Security model in one line: the app always acts as the signed-in person, and row-level
security rules in the database decide what they can see. No secret key is used in the app.

## Running it

```bash
npm install
cp .env.example .env.local     # public project address and publishable key
npm run dev                    # http://localhost:3000
```

## Checks

```bash
npm run typecheck
npm run lint
npm run build
npm run test:security          # needs DEMO_PASSWORD in .env.test.local
npm run test:e2e               # run after `npm run build`; needs Google Chrome
```

What each check covers, and how to set the demo password, is in `docs/testing.md`.

Sample families only. No real student or parent details are stored until go-live.
