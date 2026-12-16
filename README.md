# Versekit

[Open Versekit](https://versekit.vercel.app/) · [Sign up](https://versekit.vercel.app/signup)

Versekit turns a song idea into lyrics or a written prompt for a music generator. It saves the original settings and the finished text so you can revisit a song without spending more credits.

Built with Next.js 16, TypeScript, Tailwind CSS, Supabase Auth, PostgreSQL and Groq. The live app runs on Vercel.

## Try both tools

New accounts start with **10 credits**. Sign in with the supplied test account or register your own. The hosted app needs no local setup or API keys from the user.

| Action | Example | Cost | Balance from a fresh account |
| --- | --- | ---: | ---: |
| Generate Lyrics | Enter “The last train home after a summer apart”. Choose Indie, Dreamy and English. | 5 | 5 |
| Generate Prompt | Open Music prompt. Try the same idea with piano, Instrumental and Slow. | 2 | 3 |
| Open History | Filter by type, open a saved result and copy it. | 0 | 3 |

**Copy brief** copies the idea and settings. **Copy lyrics** and **Copy prompt** copy the finished text. The studio also lets you reopen the latest result for each tool. At 3 credits, you can generate another music prompt, but lyrics require 5.

## Run locally

Use Node.js 22.23.2 or a compatible Node.js 22 release, npm, a Supabase project and a free Groq API key.

### 1. Install dependencies

```sh
git clone https://github.com/ShahzaibAshfaqSal/versekit.git
cd versekit
npm ci
```

### 2. Set up Supabase

Enable email and password signups in Supabase Authentication. With **Confirm email** enabled, verify the email before signing in. The demo uses immediate signup with email confirmation disabled, which allows unverified addresses.

In the Supabase SQL Editor, run each migration once in the order below. Skip migrations already applied to the project.

1. [Profiles and generations](supabase/migrations/20261216000100_profiles_and_generations.sql) creates user profiles, the starting balance and private history.
2. [Generation requests](supabase/migrations/20261216000200_generation_requests.sql) adds request tracking, usage limits and the functions that start and finish a generation.
3. [Generation status](supabase/migrations/20261216000300_generation_status.sql) lets a signed-in user check their own requests after a refresh.

### 3. Configure the environment

Copy [`.env.example`](.env.example) to `.env.local` in the project root. In PowerShell, run `Copy-Item .env.example .env.local`. On macOS or Linux, run `cp .env.example .env.local`. Skip the copy if you already have a local configuration.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL from the Supabase Connect panel |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key beginning with `sb_publishable_` |
| `SUPABASE_SECRET_KEY` | Backend [Supabase secret key](https://supabase.com/docs/guides/api/api-keys) beginning with `sb_secret_` |
| `GROQ_API_KEY` | Key from the [Groq console](https://console.groq.com/keys) |
| `GROQ_MODEL` | `openai/gpt-oss-120b`, the model supported by this implementation |

Keep both secret keys on the server. The Supabase secret key bypasses Row Level Security. Never prefix either secret with `NEXT_PUBLIC_` or commit `.env.local`.

### 4. Start the app

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000), create an account and check that the balance shows 10 credits. Restart the development server after changing environment variables.

For Vercel, configure the same five variables before building. Set the Supabase Auth Site URL to your production origin and keep the Supabase project URL in `NEXT_PUBLIC_SUPABASE_URL`. Use HTTPS in production.

## How a generation works

1. [The server action](src/app/generate.ts) verifies the session, checks the inputs and asks PostgreSQL to start the request. The database locks the profile briefly and allows one pending request per user. It releases the lock before the AI call.
2. [The Groq client](src/lib/groq.ts) asks for separate song sections or four parts of a music prompt. It checks the response for missing or invalid content. The call times out after 30 seconds and has no automatic retries.
3. PostgreSQL saves the result and deducts credits in one transaction. A failed generation costs no credits. Supabase Row Level Security limits history reads to the signed-in user's records.
4. [The studio](src/components/studio.tsx) keeps the request ID in the current tab. After a refresh, it checks the status before enabling generation. **Check status** makes a database lookup. If the outcome is still unknown, **Retry request** reuses the ID for the same brief. A completed request returns the saved result without a second charge. Unfinished requests expire after 90 seconds.

## Free tier and limits

I chose Groq because one hosted model handles both tools and supports [structured output](https://console.groq.com/docs/structured-outputs). This lets Versekit check for missing verses or prompt sections before charging credits.

Groq [lists free limits](https://console.groq.com/docs/rate-limits) of 10 requests per minute, 100 per day, 8,000 tokens per minute and 200,000 tokens per day for this model. These limits are shared across the organization and can change. Check [your actual quota](https://console.groq.com/settings/limits).

Versekit allows 3 attempts per user per minute, 6 across the app per minute and 80 across the app in a rolling 24 hours. Failed provider calls count toward these limits. A user can have credits left when a provider limit is reached.

## Verification

Run these checks from the repository root. The provider tests use mock responses and consume no Groq quota.

```sh
node --experimental-strip-types --test tests/groq.test.mjs
npm run lint
npm run typecheck
npm run build
```

Run the SQL tests in a **disposable Supabase test database** after applying all three migrations. Each script rolls back its test data.

- [Credits](supabase/tests/credits.sql)
- [Concurrent requests, retries and late responses](supabase/tests/generation_requests.sql)
- [Request status and recovery](supabase/tests/generation_status.sql)
