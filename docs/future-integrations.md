# NexoraTech Future Integration Plan

> Internal planning document. This file is not published as website content.
> It contains no credentials, provider keys or production configuration.

## Principles

- Add integrations only when a defined product feature requires them.
- Keep all provider credentials server-side and outside source control.
- Require authentication, authorization, rate limits and audit logs before
  privileged tools can act on business data.
- Separate automated collection from editorial approval and publication.
- Complete a privacy, security and data-retention review before persistence.

## Planned platform roles

| Platform | Potential role | Gate before implementation |
|---|---|---|
| OpenRouter | Multi-model gateway and provider routing | Approved AI feature, model policy, cost limits and server-only key management |
| OpenAI / ChatGPT | Text generation, reasoning and optional image workflows | Use-case review, safety controls, disclosure and output verification |
| Gemini | Text support and automated image-generation workflows | Provider review, content policy and human approval |
| n8n | Scheduled and event-driven automation workflows | Protected deployment, credential vault, retries and audit design |
| Supabase / Postgres | Database, authentication and storage | Schema, access policy, backup, retention and migration plan |
| Vercel | Hosting and scheduled server jobs | Deployment ownership, environment separation and usage monitoring |
| GitHub and Codex | Development and version control | Branch protection, review workflow and repository access policy |
| Google Stitch | Design reference | Continue treating exports as references rather than production code |
| agent-reach | Potential agent connectivity | Security review, minimal scopes, allowlist and audit controls |

## Optional research and reference resources

The following are research/reference resources unless a documented, verified
API and an approved product need exist:

- open-design.ai
- arena.ai
- theresanaiforthat.com
- phot.ai
- promptingguide.ai
- artificialanalysis.ai

Do not scrape, automate access to or depend on these services without reviewing
their terms, data provenance, API availability and security implications.

## Suggested sequencing

1. Confirm the first user-facing AI or automation feature.
2. Define the data it receives, produces and retains.
3. Select the minimum provider set.
4. Add server-only configuration and usage limits.
5. Build a manual approval path.
6. Add observability and audit records.
7. Test failure, retry, privacy and abuse cases.
8. Enable scheduled or autonomous behavior only after review.

## Daily briefing workflow target

The future briefing system should separate:

1. Source discovery
2. Source retrieval
3. Structured extraction
4. Duplicate and date checks
5. Human source verification
6. Editorial approval
7. Publication
8. Correction and archive handling

No briefing should publish solely because an AI model generated a summary.
