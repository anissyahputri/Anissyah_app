'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  formatRupiah,
  maskRupiah,
  unmaskRupiah,
  todayWIB,
  toWIBYearMonth,
  isTransferTx,
} from '@/lib/format'
import {
  PieChart as PieIcon,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Save,
  X,
} from 'lucide-react'

interface ExpenseCategory {
  id: string
  name: string
}

export default function AnggaranPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>(todayWIB().slice(0, 7))
  const [userId, setUserId] = useState<string>('guest')
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [spentByCategory, setSpentByCategory] = useState<Record<string, number>>({})
  const [budgets, setBudgets] = useState<Record<string, number>>({})
  const [dbSupported, setDbSupported] = useState<boolean>(false)
  const [loading, setLoading] = useState<boolean>(true)

  const [editingCat, setEditingCat] = useState<ExpenseCategory | null>(null)
  const [limitInput, setLimitInput] = useState<string>('')

  const supabase = useMemo(() => createClient(), [])

  const storageKey = useCallback(
    (uid: string, month: string) => `keuangan_budgets_${uid}_${month}`,
    []
  )

  const loadData = useCallback(async () => {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const uid = user?.id || 'guest'
    setUserId(uid)

    const [catRes, txRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, type')
        .eq('type', 'expense')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('transactions')
        .select('category_id, amount, occurred_at, note, categories(name)')
        .eq('type', 'expense'),
    ])

    const expCats = ((catRes.data ?? []) as ExpenseCategory[]).filter(
      (c) => c.name !== 'Transfer Keluar'
    )
    setCategories(expCats)

    const spent: Record<string, number> = {}
    ;(txRes.data ?? []).forEach((t: any) => {
      if (isTransferTx(t)) return
      if (toWIBYearMonth(t.occurred_at) !== selectedMonth) return
      spent[t.category_id] = (spent[t.category_id] || 0) + Number(t.amount || 0)
    })
    setSpentByCategory(spent)

    // Coba baca dari tabel Supabase `monthly_budgets` bila sudah dimigrasi, jika belum fallback ke localStorage
    let loadedBudgets: Record<string, number> = {}
    const { data: dbRows, error: dbErr } = await supabase
      .from('monthly_budgets')
      .select('category_id, amount')
      .eq('month_ym', selectedMonth)

    if (!dbErr && dbRows) {
      setDbSupported(true)
      dbRows.forEach((r: any) => {
        loadedBudgets[r.category_id] = Number(r.amount || 0)
      })
    } else {
      setDbSupported(false)
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(storageKey(uid, selectedMonth))
          if (raw) loadedBudgets = JSON.parse(raw)
        } catch {
          /* ignore */
        }
      }
    }

    setBudgets(loadedBudgets)
    setLoading(false)
  }, [supabase, selectedMonth, storageKey])

  useEffect(() => {
    loadData()
  }, [loadData])

  const saveBudget = async (catId: string, amount: number) => {
    const next = { ...budgets }
    if (amount <= 0) {
      delete next[catId]
    } else {
      next[catId] = amount
    }
    setBudgets(next)

    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey(userId, selectedMonth), JSON.stringify(next))
    }

    if (dbSupported && userId !== 'guest') {
      if (amount <= 0) {
        await supabase
          .from('monthly_budgets')
          .delete()
          .eq('user_id', userId)
          .eq('category_id', catId)
          .eq('month_ym', selectedMonth)
      } else {
        await supabase.from('monthly_budgets').upsert(
          {
            user_id: userId,
            category_id: catId,
            month_ym: selectedMonth,
            amount,
          },
          { onConflict: 'user_id,category_id,month_ym' }
        )
      }
    }
    setEditingCat(null)
  }

  const totalBudget = Object.values(budgets).reduce((s, v) => s + v, 0)
  const totalSpentAll = Object.values(spentByCategory).reduce((s, v) => s + v, 0)
  const overBudgetCount = categories.filter(
    (c) => budgets[c.id] > 0 && (spentByCategory[c.id] || 0) > budgets[c.id]
  ).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400">
              <PieIcon className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Anggaran Bulanan (Budget)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Tetapkan batas pengeluaran per kategori agar arus kas bulanan tetap disiplin dan tidak bocor.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Periode:
          </label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Ringkasan Anggaran */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-blue-700 dark:text-blue-300">
            Total Batas Anggaran
          </p>
          <p className="mt-1.5 text-xl font-bold text-blue-900 dark:text-blue-200">
            {formatRupiah(totalBudget)}
          </p>
          <p className="mt-0.5 text-xs text-blue-700/80 dark:text-blue-300/80">
            Dari {Object.keys(budgets).length} kategori yang diatur
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-rose-700 dark:text-rose-300">
            Realisasi Pengeluaran ({selectedMonth})
          </p>
          <p className="mt-1.5 text-xl font-bold text-rose-900 dark:text-rose-200">
            {formatRupiah(totalSpentAll)}
          </p>
          <p className="mt-0.5 text-xs text-rose-700/80 dark:text-rose-300/80">
            {totalBudget > 0
              ? `${Math.round((totalSpentAll / totalBudget) * 100)}% dari total anggaran`
              : 'Atur batas anggaran di bawah'}
          </p>
        </div>

        <div
          className={`rounded-xl border p-4 ${
            overBudgetCount > 0
              ? 'border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/60'
              : 'border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900/60'
          }`}
        >
          <p className="text-xs font-semibold uppercase text-slate-700 dark:text-slate-300">
            Sisa Ruang Anggaran
          </p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
            {formatRupiah(totalBudget - totalSpentAll)}
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            {overBudgetCount > 0
              ? `${overBudgetCount} kategori melebihi anggaran!`
              : 'Seluruh kategori masih dalam batas aman'}
          </p>
        </div>
      </div>

      {/* Daftar Anggaran per Kategori */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-sm text-slate-500">
            Memuat data anggaran...
          </div>
        ) : (
          categories.map((cat) => {
            const limit = budgets[cat.id] || 0
            const spent = spentByCategory[cat.id] || 0
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0
            const isOver = limit > 0 && spent > limit
            const isWarning = limit > 0 && !isOver && pct >= 80

            return (
              <div
                key={cat.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Terpakai:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {formatRupiah(spent)}
                      </strong>{' '}
                      {limit > 0 ? `dari ${formatRupiah(limit)}` : '(Belum diatur batasnya)'}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      setEditingCat(cat)
                      setLimitInput(limit > 0 ? maskRupiah(String(limit)) : '')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {limit > 0 ? 'Ubah Batas' : 'Atur Anggaran'}
                  </button>
                </div>

                {limit > 0 && (
                  <>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isOver
                            ? 'bg-rose-600'
                            : isWarning
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(pct, 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      {isOver ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Melebihi batas {formatRupiah(spent - limit)} ({pct}%)
                        </span>
                      ) : isWarning ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Hampir habis ({pct}%) · Sisa {formatRupiah(limit - spent)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Aman ({pct}%) · Sisa {formatRupiah(limit - spent)}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Modal Atur Batas Anggaran */}
      {editingCat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setEditingCat(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Anggaran: {editingCat.name}
              </h3>
              <button
                onClick={() => setEditingCat(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                saveBudget(editingCat.id, unmaskRupiah(limitInput))
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Batas Maksimal Bulan {selectedMonth}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={limitInput}
                    onChange={(e) => setLimitInput(maskRupiah(e.target.value))}
                    placeholder="Contoh: 1.500.000 (kosongkan/0 untuk hapus)"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-base font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <p className="text-xs text-slate-500">
                  Isi 0 atau kosongkan jika ingin menonaktifkan batas anggaran kategori ini.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCat(null)}
                  className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary/90"
                >
                  <Save className="h-4 w-4" />
                  Simpan Anggaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
