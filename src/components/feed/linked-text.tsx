import { splitLinks } from '@/lib/links'

/** Plain text with its http(s) links made clickable (opened in a new tab). */
export function LinkedText({ text }: { text: string }) {
  return splitLinks(text).map((part, i) =>
    part.type === 'link' ? (
      <a
        key={i}
        href={part.value}
        target="_blank"
        rel="noopener noreferrer nofollow ugc"
        className="break-all text-link underline-offset-2 hover:underline"
      >
        {part.value}
      </a>
    ) : (
      part.value
    ),
  )
}
