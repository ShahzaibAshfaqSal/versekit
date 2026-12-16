# Versekit

A songwriting studio built with Next.js, TypeScript and Tailwind CSS.

## Run locally

Use Node.js 22 LTS and npm. In a Supabase project, enable email and password signups under Authentication → Sign In / Providers. Turn off Confirm Email for this demo so reviewers can sign in immediately. This means email ownership is unverified. Use the authenticated user ID for data access.

Copy `.env.example` to `.env.local` and set the project URL and publishable key from the project's Connect panel. No database password or service role key is needed. Keep `.env.local` out of Git.

From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and sign up or log in. Supabase Auth manages the accounts. The app uses server actions and HTTP-only session cookies. Use HTTPS in production.

To check authentication, open the studio in a private window. It should redirect to `/login`. Sign up with a fresh email, refresh the studio, log out, and verify that reopening `/` requires login. Sign back in with the same credentials.

## Try the preview

Select **Lyrics** or **Music prompt**, type an idea or use **Inspire me**, then adjust the details. **Copy brief** copies the current selections and idea. Switching modes keeps your edits. Reset or refresh to clear them.

The starter ideas are writing prompts. The preview makes no AI requests, stores no drafts and spends no credits.

## Next steps

1. Store balances and generation history in Postgres. The current balance is a preview. Give each new account 10 credits and keep its history private.
2. Connect the two forms to a server-side generation route. Check available credits before calling Gemini. Save the result and deduct credits together on success (5 for lyrics, 2 for a prompt).
3. Show saved work and the current balance. Test simultaneous requests, provider failures and insufficient credit.

## Planned AI setup

Both tools need text output. Gemini 3.1 Flash-Lite has [free standard input and output](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) and avoids a local model download. Use a Free tier project and check its [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) in AI Studio. Google may use free-tier content to improve its products, so use non-sensitive ideas.

When the server route is ready, copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` there. Keep the key server-side and out of Git.

## Checks

```sh
npm run lint
npm run typecheck
npm run build
```
