# PropertyDNA

AI-assisted property research and due diligence for buyers in India. A visitor describes a property in a chat, gets a free assessment, and can pay once for a full report with evidence, costs, scenarios and a PDF.

## Run it

You need Node.js 20.9 or newer. No keys, database or Docker are needed for the demo.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first start creates a small PostgreSQL database in `.data/`. Run only one copy of the app at a time against it. To start fresh, stop the app and run `npm run db:reset-local`.

## Try the whole journey

1. Choose **Analyse property**, then **Try Zervanya Skyline, Noida**, then **Fill in the sample answers**.
2. Confirm the project and start the investigation. You get the free assessment.
3. Unlock the report. Sign in with any email: demo mode shows the code on screen.
4. Choose **Payment fails**, then retry with **Payment succeeds**.
5. Read the report, download the PDF, and ask it a question in English, Hindi or Hinglish.

To see the analyst workflow, type any other property name. It gets no fictional findings, can't be bought yet, and appears under **Admin > Reports**.

## Admin

Sign in at `/sign-in` with one of these demo accounts, then go to `/admin`:

| Account | Role |
|---|---|
| `admin@demo.propertydna.test` | Administrator |
| `analyst@demo.propertydna.test` | Analyst |

With `npm run dev` the code shows on screen. With `npm start` staff codes appear only in the server log. These accounts exist only in demo databases. In production run `npm run admin:grant -- you@company.com administrator`.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit and integration tests |
| `npm run test:e2e` | Browser tests. Run `npx playwright install chromium` once, and `npm run build` first |
| `npm run check` | Typecheck, tests and build |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |

## Where things are

| Path | Holds |
|---|---|
| `src/lib/domain` | Calculations, scoring, checks, cost rules, report builder. Pure functions |
| `src/lib/intake/flow.ts` | Every chat question, and how answers are read |
| `src/lib/research` | Provider interface, adapters and job runner |
| `src/lib/services` | Intake, payments, publishing, accounts |
| `src/lib/ai` | Assistant, document reading, model client |
| `src/lib/demo/fixtures.ts` | The three fictional properties |
| `db/migrations` | Schema, row level security, guards, reference data |

More: [deployment](docs/DEPLOYMENT.md), [integrations](docs/INTEGRATIONS.md), [production checklist](docs/PRODUCTION-CHECKLIST.md), [architecture](docs/ARCHITECTURE.md).
