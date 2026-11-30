'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  createCategory,
  updateCategory,
  deleteCategory,
} from '@/lib/actions/categories'
import { Tags, Plus, Edit3, Trash2, Lock, X } from 'lucide-react'

interface CategoryRow {
  id: string
  user_id: string | null
  name: string
  type: 'income' | 'expense'
  sort_order: number
}

export default function KategoriPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([])
  const [txCounts, setTxCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  const [openModal, setOpenModal] = useState(false)
  const [editing, setEditing] = useState<CategoryRow | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<'income' | 'expense'>('expense')
  const [sortOrder, setSortOrder] = useState(10)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const supabase = useMemo(() => createClient(), [])

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [catRes, txRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, user_id, name, type, sort_order')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase.from('transactions').select('category_id'),
    ])

    setCategories((catRes.data ?? []) as CategoryRow[])

    const counts: Record<string, number> = {}
    ;(txRes.data ?? []).forEach((t: any) => {
      counts[t.category_id] = (counts[t.category_id] || 0) + 1
    })
    setTxCounts(counts)
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const openAdd = (defaultType: 'income' | 'expense') => {
    setEditing(null)
    setName('')
    setType(defaultType)
    setSortOrder(10)
    setError(null)
    setOpenModal(true)
  }

  const openEdit = (cat: CategoryRow) => {
    setEditing(cat)
    setName(cat.name)
    setType(cat.type)
    setSortOrder(cat.sort_order)
    setError(null)
    setOpenModal(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const res = editing
      ? await updateCategory(editing.id, name, sortOrder)
      : await createCategory({ name, type, sort_order: sortOrder })

    setSubmitting(false)

    if (res.error) {
      setError(res.error)
      return
    }

    setOpenModal(false)
    await fetchData()
  }

  const handleDelete = async (cat: CategoryRow) => {
    if (!confirm(`Hapus kategori "${cat.name}"?`)) return
    const res = await deleteCategory(cat.id)
    if (res.error) {
      alert(res.error)
      return
    }
    await fetchData()
  }

  const incomeCategories = categories.filter(
    (c) => c.type === 'income' && c.name !== 'Transfer Masuk'
  )
  const expenseCategories = categories.filter(
    (c) => c.type === 'expense' && c.name !== 'Transfer Keluar'
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400">
              <Tags className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Kategori Transaksi
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sesuaikan kategori pemasukan dan pengeluaran sesuai gaya hidup kamu. Kategori bawaan sistem ditandai gembok.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kategori Pemasukan */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-emerald-700 dark:text-emerald-400">
                Kategori Pemasukan
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {incomeCategories.length} kategori tersedia
              </p>
            </div>
            <button
              onClick={() => openAdd('income')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>

          <CategoryList
            items={incomeCategories}
            loading={loading}
            txCounts={txCounts}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        </div>

        {/* Kategori Pengeluaran */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-rose-700 dark:text-rose-400">
                Kategori Pengeluaran
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {expenseCategories.length} kategori tersedia
              </p>
            </div>
            <button
              onClick={() => openAdd('expense')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah
            </button>
          </div>

          <CategoryList
            items={expenseCategories}
            loading={loading}
            txCounts={txCounts}
            onEdit={openEdit}
            onDelete={handleDelete}
          />
        </div>
      </div>

      {/* Modal Tambah / Edit Kategori */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setOpenModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editing ? 'Ubah Kategori' : 'Tambah Kategori Baru'}
              </h3>
              <button
                onClick={() => setOpenModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {!editing && (
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Tipe Kategori
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as 'income' | 'expense')}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="income">Pemasukan</option>
                    <option value="expense">Pengeluaran</option>
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Kategori
                </label>
                <input
                  required
                  maxLength={50}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Investasi Dividen / Pendidikan / Tagihan Rumah"
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Urutan Tampil
                </label>
                <input
                  type="number"
                  min={0}
                  max={999}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function CategoryList({
  items,
  loading,
  txCounts,
  onEdit,
  onDelete,
}: {
  items: CategoryRow[]
  loading: boolean
  txCounts: Record<string, number>
  onEdit: (cat: CategoryRow) => void
  onDelete: (cat: CategoryRow) => void
}) {
  if (loading) {
    return <p className="py-6 text-center text-sm text-slate-500">Memuat kategori...</p>
  }
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">Belum ada kategori.</p>
  }

  return (
    <div className="space-y-2">
      {items.map((cat) => {
        const isDefault = cat.user_id === null
        const used = txCounts[cat.id] || 0
        return (
          <div
            key={cat.id}
            className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-slate-900 dark:text-white">
                  {cat.name}
                </span>
                {isDefault && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                    <Lock className="h-2.5 w-2.5" />
                    Bawaan
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Digunakan pada {used} transaksi
              </p>
            </div>

            {!isDefault && (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => onEdit(cat)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Ubah
                </button>
                <button
                  onClick={() => onDelete(cat)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
