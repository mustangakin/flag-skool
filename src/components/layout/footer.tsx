export function Footer() {
  return (
    <footer className="border-t border-stone-800 bg-stone-950 px-6 py-10">
      <div className="mx-auto max-w-6xl flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
        <p className="text-sm font-semibold text-white">Flag School</p>
        <p className="text-xs text-stone-500">
          © {new Date().getFullYear()} Flagwares. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
