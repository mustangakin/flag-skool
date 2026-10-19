# Co-Host runbook

Co-Host is Flag Skool's AI assistant. A member tags `@cohost` in a post or a comment. The answer appears as a bubble under that post or comment, never as a chat. The full design and the later phases are in the approved plan: `~/.claude/plans/i-wanted-to-take-temporal-pumpkin.md`.

This branch delivers plan Phase 0 and Phase 1: the harness and the Answerer in the feed. The classroom panel, the full creator Desk with proposals, and the MCP connector are later phases.

## How it fits together

| Piece | Where |
|---|---|
| Who is acting (session, agent run or MCP token) | `src/server/principal.ts`, `src/lib/guards.ts` |
| Post and comment writes, mentions, content events | `src/server/services/` |
| Job queue (Postgres, lease-based) and handlers | `src/server/agent/queue.ts`, `src/server/agent/jobs.ts` |
| Trigger on `@cohost` (limits, caps, visibility) | `src/server/agent/trigger.ts`, `trigger-rules.ts` |
| Tool loop, tools, tool policy, citation check | `src/server/agent/loop.ts`, `tools.ts`, `policy.ts`, `citations.ts` |
| Answerer run (context, persistence, notifications) | `src/server/agent/answerer.ts`, `prompts.ts` |
| Knowledge index and access-filtered search | `src/server/agent/knowledge/` |
| Bubble actions and UI | `src/actions/agent.ts`, `src/components/agent/` |
| Settings (Settings, then Plugins, then Co-Host) | `src/actions/admin/cohost.ts`, `src/components/admin/settings/tabs/cohost-settings.tsx` |
| Staff activity view | `/[communitySlug]/desk` |
| Eval | `evals/cohost/` |

## Safety rules the code enforces

- **Read and reply only.** Tag answers can only read content and write their own bubble. The tool set is picked in code by `policy.ts`, never by the model.
- **Access-filtered retrieval.** Private answers use what the asker can open. Public answers use only what a brand-new level-1 member can open. Locked courses come back as titles only.
- **Citation check.** The model may cite only chunks a tool returned in that run and that sit in the answer's scope. Otherwise the answer becomes "not found" and staff are flagged.
- **Private stays private.** Private answers are shown inline only to the asker. "Share with everyone" is refused when the run read any course a new member can't open, not just when it cited one.
- **Desk visibility.** Staff, moderators included, can read private questions in the Desk, never inline. The Desk page says so.
- **Untrusted member text.** Member text reaches the model inside `<untrusted>` blocks, and that includes names and member posts found by search. The answer is rendered on the server with a strict allowlist: no images, no raw HTML, and links only to pages on this site.
- **Limits.** Each member gets 10 asks per hour, and each community has a monthly answer cap. Basic allows 100 and Pro allows 1,000, overridable per community. Asks still in flight count toward the cap, and a failed answer can be retried once.
- **One worker per answer.** A run is claimed atomically, so it's never answered twice. A job that gives up marks its run failed, so the asker sees Retry.

## Turning it on

1. **Apply the migrations to the live DB, one at a time.** Never run `prisma migrate deploy` blindly. Use the session-pooler URL (port 5432) from `.env`:

   ```bash
   npx prisma db execute --file prisma/migrations/20261007200000_security_hardening/migration.sql
   npx prisma migrate resolve --applied 20261007200000_security_hardening
   npx prisma db execute --file prisma/migrations/20261007200100_notification_community/migration.sql
   npx prisma migrate resolve --applied 20261007200100_notification_community
   npx prisma db execute --file prisma/migrations/20261007200200_cohost_core/migration.sql
   npx prisma migrate resolve --applied 20261007200200_cohost_core
   ```

   The notification migration is idempotent on purpose. The live DB already has `notifications.community_id` from an out-of-repo migration (`20261007120000_platform_console_payouts_notifications`), but without a foreign key or a backfill. Find out who applied that migration and get its file into the repo.

2. **Set the environment variables** on Vercel (Production and Preview) and in `.env.local`:

   | Variable | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | The Anthropic API key. Co-Host stays off without it. |
   | `COHOST_ENABLED` | `true`. Set `false` as a global kill switch. |
   | `CRON_SECRET` | A random secret, for example from `openssl rand -hex 32`. |
   | `COHOST_MODEL_ANSWER` | Optional. Overrides the member-answer model (default `claude-haiku-4-5`). |

3. **Schedule the sweeper** every minute. Answers normally start right away through Next `after()`. The sweeper catches retries and runs that were cut short. It's a `GET` to `/api/jobs/sweep` with `Authorization: Bearer $CRON_SECRET`.
   - On Vercel Pro, add a cron in a `vercel.json` or `vercel.ts` (`* * * * *`). Vercel Cron sends the bearer automatically.
   - On Hobby, minute crons aren't allowed. Use Supabase `pg_cron` with `pg_net` to call the URL with the header instead.

4. **Index existing content.** Turning Co-Host on in Settings, then Plugins, queues a full index. To backfill by hand:

   ```bash
   npx tsx --conditions=react-server scripts/backfill-knowledge.ts flag-skool
   ```

5. **Switch it on per community** in Settings, then Plugins, then Co-Host. Start with Flag Hub only.

## Evals (spend money, so ask first)

```bash
npx tsx --conditions=react-server evals/cohost/run-eval.ts --yes           # Haiku 4.5, about $0.20
npx tsx --conditions=react-server evals/cohost/run-eval.ts --yes --judge   # adds a Sonnet 5.5 rubric judge
COHOST_MODEL_ANSWER=claude-sonnet-5-5 npx tsx --conditions=react-server evals/cohost/run-eval.ts --yes
```

The gate is 90% or more passing, with 0 leaks and 0 invalid citations. Run Haiku 4.5 and Sonnet 5.5 and compare cost per correct answer before choosing the default (plan decision O6).

## Known gaps on this branch

- **Classroom.** There's no lesson Questions panel or timestamp citations yet (Phase 2).
- **Retrieval.** It's full-text only. Embeddings come in Phase 2.
- **Desk.** It has the activity list only. Proposals, Session to Content and playbooks come in Phase 3.
- **MCP connector.** Not started (Phase 4).
- **Evals.** None have been run against the live API yet, and no end-to-end click-through has happened against a database.
- **No sweeper schedule yet.** Until step 3 above is done, only the immediate kick runs, so there's no retry safety net.
- **Owner as member.** `requireMember` now lets the community owner act even without an active membership row. Owners always get one at creation, so nothing changes in practice.
