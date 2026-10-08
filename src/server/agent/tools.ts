import 'server-only'

import type Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import type { Tier } from '@/server/agent/policy'
import type { SeenChunk } from '@/server/agent/citations'
import type { CourseScope } from '@/server/agent/knowledge/scope'
import { lockedCourseMatches, searchKnowledge } from '@/server/agent/knowledge/search'
import { untrusted } from '@/server/agent/prompts'

/** What a tool handler can see: the run's community and scope, and the chunks seen so far. */
export type ToolContext = {
  communityId: string
  scope: CourseScope
  seen: Map<string, SeenChunk>
}

export type AgentTool = {
  name: string
  tier: Tier
  definition: Anthropic.Tool
  /** Returns the text handed back to the model. Throws only on bugs. */
  run: (input: unknown, ctx: ToolContext) => Promise<string>
}

const EXCERPT_CHARS = 1600

const searchInput = z.object({ query: z.string().trim().min(1).max(200) })

const searchKnowledgeTool: AgentTool = {
  name: 'search_knowledge',
  tier: 1,
  definition: {
    name: 'search_knowledge',
    description:
      "Search this community's lessons, posts, events and About page. Returns excerpts with chunk ids you can cite. Only returns content the answer is allowed to use; locked courses come back as titles only.",
    strict: true,
    input_schema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Keywords or a short question.' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
  async run(input, ctx) {
    const { query } = searchInput.parse(input)
    const [hits, locked] = await Promise.all([
      searchKnowledge(ctx.communityId, query, ctx.scope),
      lockedCourseMatches(ctx.communityId, query, ctx.scope),
    ])
    for (const h of hits) {
      ctx.seen.set(h.chunkId, { chunkId: h.chunkId, kind: h.kind, refId: h.refId, courseId: h.courseId, title: h.title })
    }
    return JSON.stringify({
      // Member posts are untrusted text: wrap them so the model treats them as data.
      results: hits.map((h) => ({
        chunk_id: h.chunkId,
        kind: h.kind,
        title: h.title,
        excerpt:
          h.kind === 'post'
            ? untrusted('member post', h.content, EXCERPT_CHARS)
            : h.content.slice(0, EXCERPT_CHARS),
      })),
      locked_courses_that_may_cover_this: locked,
    })
  },
}

const outlineTool: AgentTool = {
  name: 'get_course_outline',
  tier: 1,
  definition: {
    name: 'get_course_outline',
    description:
      'List the classroom: courses you may use with their folders and page titles (each page has a citable id), plus locked courses with how they unlock.',
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  async run(_input, ctx) {
    const courses = await prisma.course.findMany({
      where: { id: { in: ctx.scope.allowedCourseIds } },
      orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
      select: {
        id: true,
        title: true,
        modules: {
          orderBy: { sort_order: 'asc' },
          select: {
            title: true,
            lessons: { where: { published: true }, orderBy: { sort_order: 'asc' }, select: { id: true, title: true } },
          },
        },
      },
    })
    const outline = courses.map((c) => ({
      course: c.title,
      folders: c.modules.map((m) => ({
        folder: m.title,
        pages: m.lessons.map((l) => {
          const chunkId = `lesson:${l.id}`
          ctx.seen.set(chunkId, { chunkId, kind: 'lesson', refId: l.id, courseId: c.id, title: l.title })
          return { id: chunkId, title: l.title }
        }),
      })),
    }))
    return JSON.stringify({
      courses: outline,
      locked_courses: ctx.scope.locked.map((l) => ({ title: l.title, how_to_unlock: l.reason })),
    })
  },
}

const eventsTool: AgentTool = {
  name: 'get_upcoming_events',
  tier: 0,
  definition: {
    name: 'get_upcoming_events',
    description: "List the community's next calendar events (titles, start times in UTC, location). Each has a citable id.",
    strict: true,
    input_schema: { type: 'object', properties: {}, required: [], additionalProperties: false },
  },
  async run(_input, ctx) {
    const events = await prisma.event.findMany({
      where: { community_id: ctx.communityId, starts_at: { gte: new Date() } },
      orderBy: { starts_at: 'asc' },
      take: 5,
      select: { id: true, title: true, starts_at: true, location: true },
    })
    return JSON.stringify({
      events: events.map((e) => {
        const chunkId = `event:${e.id}`
        ctx.seen.set(chunkId, { chunkId, kind: 'event', refId: e.id, courseId: null, title: e.title })
        return { id: chunkId, title: e.title, starts_at_utc: e.starts_at.toISOString(), location: e.location }
      }),
    })
  },
}

export const submitAnswerInput = z.object({
  outcome: z.enum(['answer', 'not_found']),
  answer: z.string().trim().min(1).max(4000),
  cited_ids: z.array(z.string()).max(8),
})
export type SubmitAnswerInput = z.infer<typeof submitAnswerInput>

/** Ends the run. The harness validates and stores it; it never executes anything. */
const submitAnswerTool: AgentTool = {
  name: 'submit_answer',
  tier: 2,
  definition: {
    name: 'submit_answer',
    description: 'Submit your final answer for the bubble. Call exactly once, last.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        outcome: {
          type: 'string',
          enum: ['answer', 'not_found'],
          description: '"answer" when the community content answers it; "not_found" when it does not.',
        },
        answer: { type: 'string', description: 'The bubble text in plain markdown, about 120 words at most.' },
        cited_ids: {
          type: 'array',
          items: { type: 'string' },
          description: 'Chunk, page or event ids from tool results that support the answer.',
        },
      },
      required: ['outcome', 'answer', 'cited_ids'],
      additionalProperties: false,
    },
  },
  async run() {
    return 'Received.'
  },
}

export const ANSWERER_TOOLS: AgentTool[] = [searchKnowledgeTool, outlineTool, eventsTool, submitAnswerTool]
