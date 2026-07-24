'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  type AdminCategory,
} from '@/actions/admin/categories'
import { CATEGORY_EMOJIS } from '@/lib/validations/community'
import { Button } from '@/components/ui/button'

type Draft = { name: string; emoji: string | null; adminOnly: boolean }

const EMPTY_DRAFT: Draft = { name: '', emoji: '💬', adminOnly: false }

export function CategoriesEditor() {
  const [categories, setCategories] = useState<AdminCategory[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [rowError, setRowError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  useEffect(() => {
    let active = true
    listCategories().then((res) => {
      if (!active) return
      if (res.success) setCategories(res.value)
      else setLoadError(res.error)
    })
    return () => {
      active = false
    }
  }, [])

  function startCreate() {
    setDraft(EMPTY_DRAFT)
    setRowError(null)
    setEditingId(null)
    setCreating(true)
  }

  function startEdit(cat: AdminCategory) {
    setDraft({ name: cat.name, emoji: cat.emoji, adminOnly: cat.adminOnlyPosting })
    setRowError(null)
    setCreating(false)
    setEditingId(cat.id)
  }

  function cancel() {
    setCreating(false)
    setEditingId(null)
    setRowError(null)
  }

  function submitDraft() {
    setRowError(null)
    if (!draft.name.trim()) {
      setRowError('Enter a category name.')
      return
    }
    startTransition(async () => {
      if (creating) {
        const res = await createCategory(draft)
        if (!res.success) return setRowError(res.error)
        setCategories((prev) => [...(prev ?? []), res.value])
        setCreating(false)
      } else if (editingId) {
        const res = await updateCategory(editingId, draft)
        if (!res.success) return setRowError(res.error)
        setCategories((prev) =>
          (prev ?? []).map((c) =>
            c.id === editingId
              ? { ...c, name: draft.name, emoji: draft.emoji, adminOnlyPosting: draft.adminOnly }
              : c,
          ),
        )
        setEditingId(null)
      }
      router.refresh()
    })
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await deleteCategory(id)
      if (!res.success) {
        setRowError(res.error)
        return
      }
      setCategories((prev) => (prev ?? []).filter((c) => c.id !== id))
      router.refresh()
    })
  }

  function move(index: number, dir: -1 | 1) {
    setCategories((prev) => {
      if (!prev) return prev
      const next = [...prev]
      const target = index + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      startTransition(async () => {
        await reorderCategories(next.map((c) => c.id))
        router.refresh()
      })
      return next
    })
  }

  if (loadError) return <p className="text-sm text-danger">{loadError}</p>
  if (categories === null) return <p className="text-sm text-fg-subtle">Loading categories…</p>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-fg">Categories</h3>
          <p className="text-xs text-fg-muted">Group posts in your community feed.</p>
        </div>
        {!creating && !editingId && (
          <Button size="sm" onClick={startCreate}>
            + New category
          </Button>
        )}
      </div>

      <ul className="space-y-2">
        {categories.map((cat, i) => (
          <li key={cat.id}>
            {editingId === cat.id ? (
              <DraftRow
                draft={draft}
                setDraft={setDraft}
                onSave={submitDraft}
                onCancel={cancel}
                isPending={isPending}
                error={rowError}
              />
            ) : (
              <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2.5">
                <div className="flex flex-col">
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={i === 0 || isPending}
                    onClick={() => move(i, -1)}
                    className="text-fg-subtle hover:text-fg disabled:opacity-30"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={i === categories.length - 1 || isPending}
                    onClick={() => move(i, 1)}
                    className="text-fg-subtle hover:text-fg disabled:opacity-30"
                  >
                    ▼
                  </button>
                </div>
                <span className="text-lg">{cat.emoji ?? '💬'}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-fg">{cat.name}</p>
                  <p className="text-xs text-fg-subtle">
                    {cat.postCount} {cat.postCount === 1 ? 'post' : 'posts'}
                    {cat.adminOnlyPosting && ' · admins only'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(cat)}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-fg-muted hover:bg-surface-3 hover:text-fg"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(cat.id)}
                  disabled={isPending}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10"
                >
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {categories.length === 0 && !creating && (
        <p className="rounded-lg border border-dashed border-border py-6 text-center text-sm text-fg-subtle">
          No categories yet.
        </p>
      )}

      {creating && (
        <DraftRow
          draft={draft}
          setDraft={setDraft}
          onSave={submitDraft}
          onCancel={cancel}
          isPending={isPending}
          error={rowError}
        />
      )}
    </div>
  )
}

function DraftRow({
  draft,
  setDraft,
  onSave,
  onCancel,
  isPending,
  error,
}: {
  draft: Draft
  setDraft: (d: Draft) => void
  onSave: () => void
  onCancel: () => void
  isPending: boolean
  error: string | null
}) {
  return (
    <div className="space-y-3 rounded-lg border border-link bg-surface-2 p-3">
      <div className="flex items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {CATEGORY_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setDraft({ ...draft, emoji: e })}
              className={`grid size-8 place-items-center rounded-md text-lg transition-colors ${
                draft.emoji === e ? 'bg-accent' : 'hover:bg-surface-3'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      </div>
      <input
        autoFocus
        value={draft.name}
        onChange={(e) => setDraft({ ...draft, name: e.target.value.slice(0, 40) })}
        placeholder="Category name"
        className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-fg focus:border-accent focus:outline-none"
      />
      <label className="flex items-center gap-2 text-sm text-fg-muted">
        <input
          type="checkbox"
          checked={draft.adminOnly}
          onChange={(e) => setDraft({ ...draft, adminOnly: e.target.checked })}
          className="size-4 rounded border-border-strong accent-accent"
        />
        Only admins can post here
      </label>
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-3 py-1.5 text-xs font-semibold text-fg-muted hover:bg-surface-3"
        >
          Cancel
        </button>
        <Button size="sm" onClick={onSave} isLoading={isPending}>
          Save
        </Button>
      </div>
    </div>
  )
}
