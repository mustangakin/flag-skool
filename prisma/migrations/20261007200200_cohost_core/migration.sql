-- Co-Host core: agent settings, the background job queue, run audit records,
-- answer bubbles, feedback, monthly usage, and the knowledge index.
-- Plan: ~/.claude/plans/i-wanted-to-take-temporal-pumpkin.md (Phase 1, H1.1).
-- Notifications can now come from Co-Host itself, so actor_id becomes nullable.

-- AlterTable
ALTER TABLE "notifications" ADD COLUMN     "actor_kind" TEXT NOT NULL DEFAULT 'user',
ALTER COLUMN "actor_id" DROP NOT NULL;

-- CreateTable
CREATE TABLE "community_agents" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "display_name" TEXT NOT NULL DEFAULT 'Co-Host',
    "teaching_rules" TEXT,
    "default_visibility" TEXT NOT NULL DEFAULT 'private',
    "allow_public_answers" BOOLEAN NOT NULL DEFAULT true,
    "min_level_to_ask" INTEGER NOT NULL DEFAULT 1,
    "monthly_answer_cap" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "community_agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "community_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "run_after" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 3,
    "lease_until" TIMESTAMPTZ,
    "last_error" TEXT,
    "dedupe_key" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_runs" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "principal_id" UUID NOT NULL,
    "principal_role" TEXT,
    "agent" TEXT NOT NULL,
    "surface" TEXT NOT NULL,
    "anchor_post_id" UUID,
    "anchor_comment_id" UUID,
    "anchor_lesson_id" UUID,
    "parent_reply_id" UUID,
    "input_text" TEXT NOT NULL,
    "visibility" TEXT NOT NULL DEFAULT 'private',
    "status" TEXT NOT NULL DEFAULT 'queued',
    "retries" INTEGER NOT NULL DEFAULT 0,
    "model" TEXT,
    "input_tokens" INTEGER NOT NULL DEFAULT 0,
    "output_tokens" INTEGER NOT NULL DEFAULT 0,
    "cache_read_tokens" INTEGER NOT NULL DEFAULT 0,
    "cache_write_tokens" INTEGER NOT NULL DEFAULT 0,
    "cost_micro_usd" INTEGER NOT NULL DEFAULT 0,
    "latency_ms" INTEGER,
    "tool_trace" JSONB NOT NULL DEFAULT '[]',
    "error_code" TEXT,
    "error_message" TEXT,
    "mcp_client_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMPTZ,
    "finished_at" TIMESTAMPTZ,

    CONSTRAINT "agent_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_replies" (
    "id" UUID NOT NULL,
    "run_id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "asker_id" UUID NOT NULL,
    "anchor_post_id" UUID,
    "anchor_comment_id" UUID,
    "anchor_lesson_id" UUID,
    "visibility" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "body_md" TEXT NOT NULL,
    "citations" JSONB NOT NULL DEFAULT '[]',
    "source_course_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "state" TEXT NOT NULL DEFAULT 'visible',
    "edited_by" UUID,
    "helpful_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "agent_replies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_reply_feedback" (
    "id" UUID NOT NULL,
    "reply_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_reply_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_usage_monthly" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "period" TEXT NOT NULL,
    "answers" INTEGER NOT NULL DEFAULT 0,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "cost_micro_usd" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "agent_usage_monthly_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_sources" (
    "id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "ref_id" UUID NOT NULL,
    "course_id" UUID,
    "title" TEXT NOT NULL,
    "content_hash" TEXT NOT NULL,
    "indexed_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "knowledge_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_chunks" (
    "id" UUID NOT NULL,
    "source_id" UUID NOT NULL,
    "community_id" UUID NOT NULL,
    "course_id" UUID,
    "lesson_id" UUID,
    "chunk_index" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "tokens" INTEGER NOT NULL,
    "locator" JSONB NOT NULL DEFAULT '{}',
    -- English stemming; search_knowledge also matches on the raw words, so Pidgin and names still hit.
    "fts" tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce("content", ''))) STORED,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "knowledge_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "community_agents_community_id_key" ON "community_agents"("community_id");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_dedupe_key_key" ON "jobs"("dedupe_key");

-- CreateIndex
CREATE INDEX "jobs_status_run_after_idx" ON "jobs"("status", "run_after");

-- CreateIndex
CREATE INDEX "agent_runs_community_id_created_at_idx" ON "agent_runs"("community_id", "created_at");

-- CreateIndex
CREATE INDEX "agent_runs_principal_id_created_at_idx" ON "agent_runs"("principal_id", "created_at");

-- CreateIndex
CREATE INDEX "agent_runs_anchor_post_id_idx" ON "agent_runs"("anchor_post_id");

-- CreateIndex
CREATE UNIQUE INDEX "agent_replies_run_id_key" ON "agent_replies"("run_id");

-- CreateIndex
CREATE INDEX "agent_replies_anchor_post_id_state_idx" ON "agent_replies"("anchor_post_id", "state");

-- CreateIndex
CREATE INDEX "agent_replies_anchor_comment_id_idx" ON "agent_replies"("anchor_comment_id");

-- CreateIndex
CREATE INDEX "agent_replies_anchor_lesson_id_visibility_idx" ON "agent_replies"("anchor_lesson_id", "visibility");

-- CreateIndex
CREATE UNIQUE INDEX "agent_reply_feedback_reply_id_user_id_key" ON "agent_reply_feedback"("reply_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "agent_usage_monthly_community_id_period_key" ON "agent_usage_monthly"("community_id", "period");

-- CreateIndex
CREATE UNIQUE INDEX "knowledge_sources_community_id_kind_ref_id_key" ON "knowledge_sources"("community_id", "kind", "ref_id");

-- CreateIndex
CREATE INDEX "knowledge_chunks_community_id_course_id_idx" ON "knowledge_chunks"("community_id", "course_id");

-- CreateIndex
CREATE INDEX "knowledge_chunks_source_id_chunk_index_idx" ON "knowledge_chunks"("source_id", "chunk_index");

-- AddForeignKey
ALTER TABLE "community_agents" ADD CONSTRAINT "community_agents_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_principal_id_fkey" FOREIGN KEY ("principal_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_anchor_post_id_fkey" FOREIGN KEY ("anchor_post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_anchor_comment_id_fkey" FOREIGN KEY ("anchor_comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_runs" ADD CONSTRAINT "agent_runs_anchor_lesson_id_fkey" FOREIGN KEY ("anchor_lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_replies" ADD CONSTRAINT "agent_replies_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "agent_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_replies" ADD CONSTRAINT "agent_replies_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_replies" ADD CONSTRAINT "agent_replies_asker_id_fkey" FOREIGN KEY ("asker_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_replies" ADD CONSTRAINT "agent_replies_anchor_post_id_fkey" FOREIGN KEY ("anchor_post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_replies" ADD CONSTRAINT "agent_replies_anchor_comment_id_fkey" FOREIGN KEY ("anchor_comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_replies" ADD CONSTRAINT "agent_replies_anchor_lesson_id_fkey" FOREIGN KEY ("anchor_lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_reply_feedback" ADD CONSTRAINT "agent_reply_feedback_reply_id_fkey" FOREIGN KEY ("reply_id") REFERENCES "agent_replies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_reply_feedback" ADD CONSTRAINT "agent_reply_feedback_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agent_usage_monthly" ADD CONSTRAINT "agent_usage_monthly_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_sources" ADD CONSTRAINT "knowledge_sources_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "knowledge_chunks_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "knowledge_sources"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Full-text search over knowledge chunks.
CREATE INDEX "knowledge_chunks_fts_idx" ON "knowledge_chunks" USING GIN ("fts");

-- Same posture as every other table: the app reads through Prisma (table owner,
-- bypasses RLS); RLS with no policies blocks direct PostgREST access.
ALTER TABLE "community_agents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_replies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_reply_feedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "agent_usage_monthly" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "knowledge_sources" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "knowledge_chunks" ENABLE ROW LEVEL SECURITY;
