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
import { fieldControlClasses } from '@/components/ui/field'
import { ChevronDown, ChevronUp, Plus } from 'lucide-react'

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
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-title-sm font-semibold text-fg">Categories</h3>
          <p className="text-sm text-fg-muted">Group posts in your community feed.</p>
        </div>
        {!creating && !editingId && (
          <Button size="sm" variant="secondary" onClick={startCreate}>
            <Plus size={16} aria-hidden />
            New category
          </Button>
        )}
      </div>

      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border empty:hidden">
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
              <div className="flex items-center gap-3 px-3 py-2.5">
                <div className="flex flex-col">
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={i === 0 || isPending}
                    onClick={() => move(i, -1)}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-30"
                  >
                    <ChevronUp size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={i === categories.length - 1 || isPending}
                    onClick={() => move(i, 1)}
                    className="grid size-6 place-items-center rounded text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-30"
                  >
                    <ChevronDown size={16} aria-hidden />
                  </button>
                </div>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-base">{cat.emoji ?? '💬'}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-fg">{cat.name}</p>
                  <p className="text-caption text-fg-subtle">
                    <span className="tabular-nums">{cat.postCount}</span> {cat.postCount === 1 ? 'post' : 'posts'}
                    {cat.adminOnlyPosting && ' · Admins only'}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => startEdit(cat)}>
                  Edit
                </Button>
                <Button variant="danger" size="sm" onClick={() => remove(cat.id)} disabled={isPending}>
                  Delete
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {categories.length === 0 && !creating && (
        <p className="rounded-card border border-dashed border-border py-8 text-center text-sm text-fg-muted">
          No categories yet. Add one to help members find posts.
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
    <div className="space-y-3 rounded-card border border-border-strong bg-surface p-3">
      <div className="flex items-center gap-2">
        <div className="flex flex-wrap gap-1">
          {CATEGORY_EMOJIS.map((e) => (
            <button
              key={e}
              type="button"
              aria-label={`Use ${e}`}
              aria-pressed={draft.emoji === e}
              onClick={() => setDraft({ ...draft, emoji: e })}
              className={`grid size-9 place-items-center rounded-lg text-lg transition-colors ${
                draft.emoji === e ? 'bg-surface-3 ring-1 ring-fg' : 'hover:bg-surface-2'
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
        aria-label="Category name"
        className={`${fieldControlClasses} h-10 w-full px-3 md:text-sm`}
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
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" onClick={onSave} isLoading={isPending}>
          Save
        </Button>
      </div>
    </div>
  )
}
