/** Small accent count pinned to the corner of an icon button. Renders nothing at 0. */
export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span
      aria-hidden
      className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.625rem] font-semibold leading-none text-accent-fg tabular-nums ring-2 ring-bg"
    >
      {count > 9 ? '9+' : count}
    </span>
  )
}
