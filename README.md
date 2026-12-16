# Versekit

A songwriting studio built with Next.js, TypeScript, Supabase and Groq.

## AI provider and free tier

Both tools need text generation. Groq hosts `openai/gpt-oss-120b` on its free plan, so the reviewer can use the deployed app without downloading a model. It supports [strict structured outputs](https://console.groq.com/docs/structured-outputs). Versekit requests separate song sections or four parts of a music prompt, then checks that each part is usable before saving and charging credits.

Use a **Free** organization and confirm the plan and model quotas in [Groq Console](https://console.groq.com/settings/limits). The [published free limits](https://console.groq.com/docs/rate-limits) for this model are 10 requests per minute, 100 per day, 8,000 tokens per minute and 200,000 per day. These are shared by the organization and can change. Other apps or a burst of long requests can exhaust a quota before Versekit reaches its own limits.

## Run locally

Use Node.js 22 LTS and npm. Enable email and password signups under Supabase Authentication → Sign In / Providers. For immediate demo access, turn off Confirm Email. Anyone can then register with an unverified address. Data access uses the authenticated user ID.

Copy `.env.example` to `.env.local`. Keep this file out of Git.

- Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the Supabase Connect panel.
- Set `SUPABASE_SECRET_KEY` from Project Settings → API Keys → Secret keys. This [server key](https://supabase.com/docs/guides/getting-started/api-keys) bypasses Row Level Security. Never expose it to the browser.
- Set `GROQ_API_KEY` from the [Groq console](https://console.groq.com/keys). Leave `GROQ_MODEL=openai/gpt-oss-120b` for strict structured output. Both secret keys belong only in server environment variables.

In the project's SQL Editor, run each migration once, in order. Skip migrations already applied.

1. [Profiles and generations](supabase/migrations/20261216000100_profiles_and_generations.sql) creates private per-user history and gives existing and new users 10 credits.
2. [Generation requests](supabase/migrations/20261216000200_generation_requests.sql) adds server-only functions for admitting requests and saving results.
3. [Generation status](supabase/migrations/20261216000300_generation_status.sql) lets signed-in users check their own pending requests and recover saved results.

From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and sign up or log in. The app uses HTTP-only session cookies. Use HTTPS in production.

## Studio

- **Generate Lyrics** uses the idea, genre, mood and language to write a song for 5 credits.
- **Generate Prompt** uses the idea, genre, mood, vocal style and tempo to create a music-generation prompt for 2 credits. Specify instruments or leave the field blank for suggestions. Select **Instrumental** for music without vocals.

Use the copy button on a saved result to paste it into another tool. **Last lyrics** and **Last prompt** reopen the most recent result in each tab after refreshing. **Copy brief** copies just the idea and settings locally.

Open **History** to browse your saved lyrics and music prompts, newest first. Filter by type and select a title to see the original brief, result, date and credit cost. The history page reads only the signed-in user's records with their Supabase session. Opening or copying saved work is free and makes no Groq calls.

The server validates the active session before starting a request. The database locks the profile while checking the balance and allows one pending request per user. It releases the lock before calling Groq. The provider call has a 30-second timeout and no automatic retries. The next request clears any reservation older than 90 seconds.

Saving the output and deducting credits happen in one transaction. Failed requests cost nothing. The studio remembers the request ID in session storage for this tab. If you refresh while generating, both tools stay disabled while the studio checks Supabase. A completed request restores the result and balance. The status check never calls Groq. If the connection fails, **Check status** repeats the lookup. For an interrupted job, the database stops accepting results after 90 seconds. You can then start a new generation.

The app admits at most 3 attempts per user per minute, 6 across the app per minute and 80 across the app in a rolling 24 hours. Failed provider calls count towards these caps. [Groq limits](https://console.groq.com/docs/rate-limits) also apply across the organization, including token limits. Server logs contain request IDs, states, durations and error codes. Song content is stored in the owner's generation history.

## Checks

Run the [credit tests](supabase/tests/credits.sql), [request tests](supabase/tests/generation_requests.sql) and [status tests](supabase/tests/generation_status.sql) in a disposable local database after all three migrations. Each test rolls back its changes. The provider tests below mock all Groq requests.

```sh
node --experimental-strip-types --test tests/groq.test.mjs
npm run lint
npm run typecheck
npm run build
```
