# Architecture

**One app.** Next.js App Router serves pages, API routes and admin actions. Research runs after the response through `after()`. Each step is claimed in the database, so a status poll or `/api/cron` can safely resume a run that was cut short.

**Demo and production can't mix.** A database is stamped with its mode. Triggers reject any row whose `is_demo` flag disagrees, and a check constraint rejects simulated payments outside demo. The simulated payment endpoint returns 404 in production.

**The paywall is in the database.** Customer reads run as the `propertydna_customer` role under row level security. `report_versions` rows are visible only with a live `report_entitlements` row. The one function that grants an entitlement is `fulfil()` in `services/payments.ts`.

**Scores have no AI in them.** `domain/scoring.ts` starts each category at 60, adds up to 10 for an evidenced positive finding and subtracts by severity. Price uses the gap from the comparable median, and investment uses net yield. There is no overall score unless 70% of the weight is evidenced, including legal and price. A verified critical concern caps the total at 35.

**AI is optional and checked.** It can read documents, answer questions and draft summaries. Any answer containing a number that isn't in the report is discarded and replaced with one read straight from the report.

**Published versions are frozen.** A correction creates a new version.

## Choices that differ from the brief

- **Sign-in** is built in (email code, hashed, 10 minutes, 5 tries) rather than Supabase Auth, so the same tested code runs with or without Supabase.
- **Supabase** provides PostgreSQL and file storage. The app connects directly, not through Supabase's public API.
- **UI components** follow shadcn/ui's pattern (Radix, class-variance-authority, Tailwind) and live in `src/components/ui`.

## Report lifecycle

Draft, Submitted, Research in progress, Preliminary assessment ready, Awaiting payment, Payment confirmed, Detailed research, Analyst review, Completed, Delivered. Correction requested returns to Analyst review. Refunded ends access. Allowed moves are in `domain/lifecycle.ts`. Only demo samples skip analyst review, and they say so.
