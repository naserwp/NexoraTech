# NexoraTech

A hub for my own product ideas, AI automation experiments and technology planning.

**Live site:** https://nexora-tech-ebon.vercel.app

## What's inside

- **Projects:** product ideas and prototypes, each with its own page and status (live, in development or concept)
- **Briefings:** AI-assisted briefings with an archive, generated server-side and reviewed before publishing
- **Articles and feed:** notes on automation, AI and product work
- **Admin:** protected dashboard for managing content
- **Design system:** documented tokens, typography and components (see `nexoratech_design_system` and `design.md_*`)

## Stack

Next.js (App Router) · TypeScript · Supabase · OpenRouter · Vercel

## Run locally

Use Node 20 or newer.

```bash
npm install
cp .env.example .env.local   # add your own keys
npm run dev
```

Tests: `npm run typecheck` and the `test:*` scripts in `package.json`.

## Docs

Design and readiness notes live in [`docs/`](docs).
