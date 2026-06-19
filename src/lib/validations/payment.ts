import { z } from 'zod'

export const paystackWebhookSchema = z.object({
  event: z.string(),
  data: z.object({
    id: z.number(),
    reference: z.string().min(1),
    status: z.string(),
    amount: z.number().int().positive(),
    channel: z.string().optional(),
    paid_at: z.string().nullable().optional(),
    customer: z.object({
      email: z.string().email(),
      id: z.number(),
    }),
    metadata: z.record(z.string(), z.unknown()).optional(),
  }),
})

export type PaystackWebhookPayload = z.infer<typeof paystackWebhookSchema>
