# Integrations

| Integration | State | Without a key |
|---|---|---|
| Razorpay | Built. Tested against a mock, not against Razorpay itself | Demo: simulated. Production: payments closed |
| Resend email | Built. Not tested against the live service | Demo: code on screen. Production: sign-in closed |
| Supabase Storage | Built. Not tested against the live service | Demo: local folder. Production: uploads closed |
| AI model | Built. Not tested against a live model | Assistant quotes the report. Text PDFs are read by pattern matching. Scans go to an analyst |
| Google Maps embed | Built. Not tested with a key | Map is hidden |
| RERA, MCA, land records, eCourts, IBBI, NCLT, consumer commission, CPCB and other portals | **Not connected.** Adapter only | An analyst does the lookup |
| Registered sales and market data | **Not connected.** Needs a licence | An analyst enters comparables |

## Add a research source

Implement `ResearchProvider` in `src/lib/research/providers.ts` and replace its `notConnected(...)` entry:

```ts
const mca: ResearchProvider = {
  key: "mca", step: "developer",
  async run({ property }) {
    // Return { state: "not_connected", reason } if a key is missing.
    return { state: "ok", findings: [/* each needs a source URL, evidence, status and severity */] };
  },
};
```

The key must match a row in `research_sources`. Verified findings without a source URL or file are rejected by the database. Don't automate portals that use CAPTCHAs or forbid it.

## Update stamp duty or GST

Edit `src/lib/domain/cost-rules.ts`. Set `to` on the old rule and add a new one with its `from` date. Uttar Pradesh, Karnataka, Telangana and Maharashtra are included. Other states ask the buyer for the rate. Rates came from published guides on 27 December 2026, not from the state portals. Sources disagree on Telangana, so the higher figure is used.
