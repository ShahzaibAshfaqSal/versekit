# Versekit

A songwriting studio built with Next.js, TypeScript and Tailwind CSS.

## Run locally

Use Node.js 22 LTS and npm. From the repository root, run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The preview runs without credentials.

## Try the preview

Select **Lyrics** or **Music prompt**, type an idea or use **Inspire me**, then adjust the details. **Copy brief** copies the current selections and idea. Switching modes keeps your edits. Reset or refresh to clear them.

The starter ideas are writing prompts. The preview makes no AI requests, stores no drafts and spends no credits.

## Next steps

1. Add Supabase Auth and Postgres. Give each new account 10 credits and keep its generation history private.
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
