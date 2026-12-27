# Deployment

Use a separate database for each mode. Vercel and Supabase are assumed; any Node host with PostgreSQL 15+ works.

1. **Supabase.** Create a project and a **private** bucket called `documents`. Copy the transaction pooler connection string, project URL and service role key.
2. **Migrate** from your computer:
   ```bash
   APP_MODE=production APP_SECRET=... DATABASE_URL=... npm run db:migrate
   APP_MODE=production APP_SECRET=... DATABASE_URL=... npm run admin:grant -- you@company.com administrator
   ```
   Run `db:migrate` again before each release that adds a migration.
3. **Resend.** Verify your sending domain, then set `RESEND_API_KEY` and `EMAIL_FROM`. Nobody can sign in without this.
4. **Vercel.** Import the repository and set the variables from `.env.example` with `APP_MODE=production` and `APP_URL` as your https address.
5. **Razorpay.** Add a webhook to `https://yourdomain/api/webhooks/razorpay` for `payment.captured`, `payment.failed`, `order.paid` and `refund.processed`. Set its secret as `RAZORPAY_WEBHOOK_SECRET`. Turn on UPI, cards and net banking.
6. **Scheduled job.** Set `CRON_SECRET` and call `/api/cron` daily or more often with `Authorization: Bearer <CRON_SECRET>`. It resumes stuck research and applies data retention.
7. **Test** with Razorpay test keys on a staging deployment before you switch to live keys.

If you host somewhere other than Vercel, put the app behind a proxy that sets `X-Real-IP` itself. Rate limits rely on it.
