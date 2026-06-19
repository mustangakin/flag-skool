export default function LessonLoading() {
  return (
    <div className="-mx-4 -my-8 flex h-[calc(100vh-4rem)] sm:-mx-6 lg:-mx-8">
      {/* Sidebar skeleton */}
      <div className="hidden w-80 shrink-0 border-r border-stone-800 bg-stone-900 lg:block">
        <div className="border-b border-stone-800 px-4 py-3">
          <div className="h-3 w-24 animate-pulse rounded bg-stone-800" />
        </div>
        <div className="space-y-1 p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-2">
              <div className="h-4 w-4 animate-pulse rounded-full bg-stone-800" />
              <div className="h-4 flex-1 animate-pulse rounded bg-stone-800" />
            </div>
          ))}
        </div>
      </div>

      {/* Main content skeleton */}
      <main className="flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
          <div className="aspect-video w-full animate-pulse rounded-2xl bg-stone-800" />
          <div className="mt-6 space-y-3">
            <div className="h-8 w-2/3 animate-pulse rounded-lg bg-stone-800" />
            <div className="h-4 w-full animate-pulse rounded bg-stone-800" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-stone-800" />
          </div>
        </div>
      </main>
    </div>
  )
}
