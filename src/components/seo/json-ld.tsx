import { jsonLdString } from '@/lib/seo'

/** Structured data for search engines (schema.org). Server-rendered, no client JS. */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(data) }} />
}
