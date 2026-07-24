/** Final state for Skool tabs that need the multi-community monetization layer. */
export function ComingSoonTab({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-fg">{title}</h2>
      <div className="mt-6 grid place-items-center rounded-card border border-dashed border-border py-16 text-center">
        <span className="text-3xl">🚧</span>
        <p className="mt-3 max-w-sm text-sm text-fg-muted">{description}</p>
        <span className="mt-3 rounded-pill bg-surface-2 px-3 py-1 text-xs font-medium text-fg-subtle">
          Coming soon
        </span>
      </div>
    </div>
  )
}
