'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import {
  formatRupiah,
  formatTanggal,
  maskRupiah,
  unmaskRupiah,
  todayWIB,
  nowWIBTime,
  toWIBDateInput,
  toWIBTimeInput,
  toWIBYearMonth,
  isTransferTx,
} from '@/lib/format'
import { downloadCSV } from '@/lib/csv'
import {
  createTransaction,
  updateTransaction,
  deleteTransaction,
  type TransactionFormValues,
} from '@/lib/actions/transactions'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Plus,
  Trash2,
  Edit3,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  Download,
  TrendingUp,
  TrendingDown,
  Receipt,
  Award,
  Calculator,
  RotateCcw,
} from 'lucide-react'
import Link from 'next/link'

interface Category {
  id: string
  name: string
  type: 'income' | 'expense'
}

interface Account {
  id: string
  name: string
  type: string
  is_active: boolean
  balance: number
}

interface TransactionRow {
  id: string
  account_id: string
  category_id: string
  type: 'income' | 'expense'
  amount: number
  occurred_at: string
  note: string | null
  kategori: string
  sumber: string
}

const MONTH_NAMES = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
]

const formSchema = z.object({
  type: z.enum(['income', 'expense']),
  account_id: z.string().min(1, 'Sumber dana wajib dipilih'),
  amount: z
    .string()
    .min(1, 'Jumlah wajib diisi')
    .refine((v) => unmaskRupiah(v) > 0, 'Jumlah harus lebih dari Rp 0'),
  category_id: z.string().min(1, 'Kategori wajib dipilih'),
  tgl: z.string().min(1, 'Tanggal wajib diisi'),
  jam: z.string().min(1, 'Jam wajib diisi'),
  note: z
    .string()
    .max(255, 'Catatan maksimal 255 karakter')
    .optional()
    .or(z.literal('')),
})

type FormFields = z.infer<typeof formSchema>

export default function TransactionManager({
  mode,
}: {
  mode: 'income' | 'expense' | 'all'
}) {
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = useState<'income' | 'expense' | 'all'>(mode)

  const [openForm, setOpenForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [categories, setCategories] = useState<Category[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<TransactionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Filter
  const [searchQuery, setSearchQuery] = useState('')
  const [filterTahun, setFilterTahun] = useState<string>('all')
  const [filterBulan, setFilterBulan] = useState<string>('all')
  const [filterKategori, setFilterKategori] = useState<string>('all')
  const [filterSumber, setFilterSumber] = useState<string>('all')
  const [hideTransfer, setHideTransfer] = useState<boolean>(mode !== 'all')

  // Pagination
  const [page, setPage] = useState(1)
  const PAGE_SIZE = 20

  const supabase = useMemo(() => createClient(), [])

  const defaultTxType: 'income' | 'expense' =
    mode === 'income'
      ? 'income'
      : mode === 'expense'
      ? 'expense'
      : activeTab === 'income'
      ? 'income'
      : 'expense'

  const form = useForm<FormFields>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      type: defaultTxType,
      account_id: '',
      amount: '',
      category_id: '',
      tgl: todayWIB(),
      jam: nowWIBTime(),
      note: '',
    },
  })

  const fetchData = useCallback(async () => {
    setLoading(true)
    let txQuery = supabase
      .from('transactions')
      .select(
        'id, account_id, category_id, type, amount, occurred_at, note, categories(name), accounts(name)'
      )
      .order('occurred_at', { ascending: false })

    if (mode !== 'all') {
      txQuery = txQuery.eq('type', mode)
    }

    const [catRes, accRes, txRes] = await Promise.all([
      supabase
        .from('categories')
        .select('id, name, type')
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('account_balances')
        .select('id, name, type, is_active, balance')
        .order('name', { ascending: true }),
      txQuery,
    ])

    setCategories((catRes.data ?? []) as Category[])
    setAccounts(
      (accRes.data ?? []).map((a: any) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        is_active: a.is_active,
        balance: Number(a.balance || 0),
      }))
    )
    setTransactions(
      (txRes.data ?? []).map((t: any) => ({
        id: t.id,
        account_id: t.account_id,
        category_id: t.category_id,
        type: t.type,
        amount: Number(t.amount || 0),
        occurred_at: t.occurred_at,
        note: t.note,
        kategori: Array.isArray(t.categories)
          ? t.categories[0]?.name || '-'
          : t.categories?.name || '-',
        sumber: Array.isArray(t.accounts)
          ? t.accounts[0]?.name || '-'
          : t.accounts?.name || '-',
      }))
    )
    setLoading(false)
  }, [supabase, mode])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Buka dialog otomatis jika ada query ?tambah=1
  useEffect(() => {
    if (searchParams.get('tambah') === '1') {
      form.reset({
        type: defaultTxType,
        account_id: '',
        amount: '',
        category_id: '',
        tgl: todayWIB(),
        jam: nowWIBTime(),
        note: '',
      })
      setEditingId(null)
      setFormError(null)
      setOpenForm(true)
    }
    const tabParam = searchParams.get('tab')
    if (mode === 'all') {
      if (tabParam === 'pemasukan') setActiveTab('income')
      else if (tabParam === 'pengeluaran') setActiveTab('expense')
    }
  }, [searchParams, mode, defaultTxType, form])

  // Daftar tahun unik untuk filter
  const availableYears = useMemo(() => {
    const yrs = new Set<string>()
    yrs.add(todayWIB().slice(0, 4))
    transactions.forEach((t) => {
      yrs.add(toWIBYearMonth(t.occurred_at).slice(0, 4))
    })
    return Array.from(yrs).sort((a, b) => b.localeCompare(a))
  }, [transactions])

  const effectiveTypeFilter = mode === 'all' ? activeTab : mode

  const filterCategoriesList = useMemo(() => {
    return categories.filter((c) => {
      if (effectiveTypeFilter !== 'all' && c.type !== effectiveTypeFilter) return false
      if (hideTransfer && (c.name === 'Transfer Masuk' || c.name === 'Transfer Keluar')) {
        return false
      }
      return true
    })
  }, [categories, effectiveTypeFilter, hideTransfer])

  const filtered = useMemo(() => {
    return transactions.filter((t) => {
      if (effectiveTypeFilter !== 'all' && t.type !== effectiveTypeFilter) return false
      if (hideTransfer && isTransferTx(t)) return false

      const ym = toWIBYearMonth(t.occurred_at) // "YYYY-MM"
      if (filterTahun !== 'all' && !ym.startsWith(filterTahun)) return false
      if (filterBulan !== 'all' && ym.slice(5, 7) !== filterBulan) return false
      if (filterKategori !== 'all' && t.category_id !== filterKategori) return false
      if (filterSumber !== 'all' && t.account_id !== filterSumber) return false

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchNote = (t.note || '').toLowerCase().includes(q)
        const matchCat = t.kategori.toLowerCase().includes(q)
        const matchAcc = t.sumber.toLowerCase().includes(q)
        if (!matchNote && !matchCat && !matchAcc) return false
      }
      return true
    })
  }, [
    transactions,
    effectiveTypeFilter,
    hideTransfer,
    filterTahun,
    filterBulan,
    filterKategori,
    filterSumber,
    searchQuery,
  ])

  // Statistik Ringkas
  const stats = useMemo(() => {
    const currentYM = todayWIB().slice(0, 7)
    const pureTx = transactions.filter((t) => !isTransferTx(t))

    const totalFilteredIncome = filtered
      .filter((t) => t.type === 'income')
      .reduce((s, t) => s + t.amount, 0)
    const totalFilteredExpense = filtered
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0)

    const monthIncome = pureTx
      .filter((t) => t.type === 'income' && toWIBYearMonth(t.occurred_at) === currentYM)
      .reduce((s, t) => s + t.amount, 0)
    const monthExpense = pureTx
      .filter((t) => t.type === 'expense' && toWIBYearMonth(t.occurred_at) === currentYM)
      .reduce((s, t) => s + t.amount, 0)

    // Kategori terbesar pada hasil filter
    const byCat = new Map<string, number>()
    filtered.forEach((t) => {
      byCat.set(t.kategori, (byCat.get(t.kategori) || 0) + t.amount)
    })
    let topCategory = '-'
    let topCategoryVal = 0
    byCat.forEach((val, key) => {
      if (val > topCategoryVal) {
        topCategoryVal = val
        topCategory = key
      }
    })

    const totalFilteredPrimary =
      mode === 'income'
        ? totalFilteredIncome
        : mode === 'expense'
        ? totalFilteredExpense
        : totalFilteredIncome - totalFilteredExpense

    const avgTx =
      filtered.length > 0
        ? Math.round(
            (mode === 'income'
              ? totalFilteredIncome
              : mode === 'expense'
              ? totalFilteredExpense
              : totalFilteredIncome + totalFilteredExpense) / filtered.length
          )
        : 0

    return {
      totalFilteredIncome,
      totalFilteredExpense,
      totalFilteredPrimary,
      monthIncome,
      monthExpense,
      topCategory,
      topCategoryVal,
      avgTx,
      count: filtered.length,
    }
  }, [filtered, transactions, mode])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paged = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  const openAddDialog = (txType?: 'income' | 'expense') => {
    const targetType = txType ?? defaultTxType
    const activeAccounts = accounts.filter((a) => a.is_active)
    form.reset({
      type: targetType,
      account_id: activeAccounts[0]?.id || '',
      amount: '',
      category_id: '',
      tgl: todayWIB(),
      jam: nowWIBTime(),
      note: '',
    })
    setEditingId(null)
    setFormError(null)
    setOpenForm(true)
  }

  const handleEdit = (t: TransactionRow) => {
    setEditingId(t.id)
    setFormError(null)
    form.reset({
      type: t.type,
      account_id: t.account_id,
      amount: maskRupiah(String(t.amount)),
      category_id: t.category_id,
      tgl: toWIBDateInput(t.occurred_at),
      jam: toWIBTimeInput(t.occurred_at),
      note: t.note || '',
    })
    setOpenForm(true)
  }

  const onSubmit = async (values: FormFields) => {
    setFormError(null)
    setSubmitting(true)
    const rawAmount = unmaskRupiah(values.amount)
    const payload: TransactionFormValues = {
      account_id: values.account_id,
      amount: rawAmount,
      category_id: values.category_id,
      tgl: values.tgl,
      jam: values.jam,
      note: values.note || undefined,
    }

    const res = editingId
      ? await updateTransaction(editingId, values.type, payload)
      : await createTransaction(values.type, payload)

    setSubmitting(false)

    if (res.error) {
      const errObj = res.error as Record<string, string[] | undefined>
      const msg =
        errObj._form?.[0] ||
        Object.values(errObj).flat()[0] ||
        'Gagal menyimpan transaksi'
      setFormError(msg)
      return
    }

    setEditingId(null)
    setOpenForm(false)
    setPage(1)
    await fetchData()
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setDeleteError(null)
    const res = await deleteTransaction(deletingId)
    if (res.error) {
      setDeleteError(res.error)
      return
    }
    setDeletingId(null)
    await fetchData()
  }

  const handleExportCSV = () => {
    const label =
      mode === 'income'
        ? 'pemasukan'
        : mode === 'expense'
        ? 'pengeluaran'
        : 'semua-transaksi'
    downloadCSV(
      `laporan-${label}-${todayWIB()}.csv`,
      ['Tanggal (WIB)', 'Tipe', 'Kategori', 'Sumber Dana', 'Nominal (Rp)', 'Catatan'],
      filtered.map((t) => [
        formatTanggal(t.occurred_at),
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.kategori,
        t.sumber,
        t.amount,
        t.note || '',
      ])
    )
  }

  const resetFilters = () => {
    setSearchQuery('')
    setFilterTahun('all')
    setFilterBulan('all')
    setFilterKategori('all')
    setFilterSumber('all')
    setPage(1)
  }

  const hasActiveFilter =
    searchQuery !== '' ||
    filterTahun !== 'all' ||
    filterBulan !== 'all' ||
    filterKategori !== 'all' ||
    filterSumber !== 'all'

  const watchedFormType = form.watch('type')
  const watchedAccountId = form.watch('account_id')
  const selectedAccount = accounts.find((a) => a.id === watchedAccountId)
  const formCategories = categories.filter(
    (c) =>
      c.type === watchedFormType &&
      c.name !== 'Transfer Masuk' &&
      c.name !== 'Transfer Keluar'
  )

  const pageTitle =
    mode === 'income'
      ? 'Pemasukan'
      : mode === 'expense'
      ? 'Pengeluaran'
      : 'Riwayat Semua Transaksi'

  const pageSubtitle =
    mode === 'income'
      ? 'Catat gaji, penghasilan tambahan, bonus, dan semua sumber pemasukan kamu.'
      : mode === 'expense'
      ? 'Catat dan kendalikan seluruh pengeluaran harian maupun bulanan kamu.'
      : 'Gabungan seluruh catatan pemasukan, pengeluaran, dan mutasi transfer.'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            {mode === 'income' && (
              <span className="p-2 rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400">
                <TrendingUp className="h-5 w-5" />
              </span>
            )}
            {mode === 'expense' && (
              <span className="p-2 rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400">
                <TrendingDown className="h-5 w-5" />
              </span>
            )}
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {pageTitle}
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
            className="flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </button>

          {mode === 'income' && (
            <button
              onClick={() => openAddDialog('income')}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Tambah Pemasukan
            </button>
          )}

          {mode === 'expense' && (
            <button
              onClick={() => openAddDialog('expense')}
              className="flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Tambah Pengeluaran
            </button>
          )}

          {mode === 'all' && (
            <>
              <button
                onClick={() => openAddDialog('income')}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Pemasukan
              </button>
              <button
                onClick={() => openAddDialog('expense')}
                className="flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-rose-700 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Pengeluaran
              </button>
            </>
          )}
        </div>
      </div>

      {/* Kartu Ringkasan Statistik */}
      {mode === 'income' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryMiniCard
            title="Total Pemasukan (Filter)"
            value={formatRupiah(stats.totalFilteredIncome)}
            sub={`${stats.count} transaksi ditampilkan`}
            tone="emerald"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <SummaryMiniCard
            title="Pemasukan Bulan Ini"
            value={formatRupiah(stats.monthIncome)}
            sub="Diluar transfer antar akun"
            tone="blue"
            icon={<Receipt className="h-4 w-4" />}
          />
          <SummaryMiniCard
            title="Sumber Kategori Terbesar"
            value={stats.topCategory}
            sub={stats.topCategoryVal > 0 ? formatRupiah(stats.topCategoryVal) : 'Belum ada data'}
            tone="purple"
            icon={<Award className="h-4 w-4" />}
          />
          <SummaryMiniCard
            title="Rata-rata per Transaksi"
            value={formatRupiah(stats.avgTx)}
            sub="Rata-rata pemasukan terfilter"
            tone="amber"
            icon={<Calculator className="h-4 w-4" />}
          />
        </div>
      )}

      {mode === 'expense' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SummaryMiniCard
            title="Total Pengeluaran (Filter)"
            value={formatRupiah(stats.totalFilteredExpense)}
            sub={`${stats.count} transaksi ditampilkan`}
            tone="rose"
            icon={<TrendingDown className="h-4 w-4" />}
          />
          <SummaryMiniCard
            title="Pengeluaran Bulan Ini"
            value={formatRupiah(stats.monthExpense)}
            sub="Diluar transfer antar akun"
            tone="amber"
            icon={<Receipt className="h-4 w-4" />}
          />
          <SummaryMiniCard
            title="Pengeluaran Terbesar"
            value={stats.topCategory}
            sub={stats.topCategoryVal > 0 ? formatRupiah(stats.topCategoryVal) : 'Belum ada data'}
            tone="purple"
            icon={<Award className="h-4 w-4" />}
          />
          <SummaryMiniCard
            title="Rata-rata Pengeluaran"
            value={formatRupiah(stats.avgTx)}
            sub="Per transaksi terfilter"
            tone="blue"
            icon={<Calculator className="h-4 w-4" />}
          />
        </div>
      )}

      {mode === 'all' && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'expense', label: 'Pengeluaran' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id)
                setFilterKategori('all')
                setPage(1)
              }}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === item.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Bar Filter & Pencarian */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Cari catatan / kategori..."
              className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <select
            value={filterTahun}
            onChange={(e) => {
              setFilterTahun(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>

          <select
            value={filterBulan}
            onChange={(e) => {
              setFilterBulan(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Semua Bulan</option>
            {MONTH_NAMES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <select
            value={filterKategori}
            onChange={(e) => {
              setFilterKategori(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Semua Kategori</option>
            {filterCategoriesList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterSumber}
            onChange={(e) => {
              setFilterSumber(e.target.value)
              setPage(1)
            }}
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="all">Semua Sumber Dana</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hideTransfer}
              onChange={(e) => {
                setHideTransfer(e.target.checked)
                setPage(1)
              }}
              className="rounded border-slate-300 text-primary focus:ring-primary"
            />
            Sembunyikan mutasi transfer antar sumber dana
          </label>

          <div className="flex items-center gap-3">
            {hasActiveFilter && (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset filter
              </button>
            )}
            <span>
              Menampilkan <strong>{paged.length}</strong> dari{' '}
              <strong>{filtered.length}</strong> transaksi
            </span>
          </div>
        </div>
      </div>

      {/* Tabel Transaksi */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-x-auto">
        <table className="w-full text-left min-w-[680px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Tanggal & Jam
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Kategori
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Sumber Dana
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Catatan
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Nominal
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  Memuat data transaksi...
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  Belum ada data transaksi yang sesuai filter.
                </td>
              </tr>
            ) : (
              paged.map((t) => (
                <tr
                  key={t.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatTanggal(t.occurred_at)}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        t.type === 'income'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400'
                      }`}
                    >
                      {t.kategori}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-900 dark:text-white font-medium">
                    {t.sumber}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400 max-w-xs truncate">
                    {t.note || '-'}
                  </td>
                  <td
                    className={`px-4 py-3 text-sm font-semibold text-right whitespace-nowrap ${
                      t.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {t.type === 'income' ? '+' : '-'}
                    {formatRupiah(t.amount)}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      onClick={() => handleEdit(t)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline mr-3"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Ubah
                    </button>
                    <button
                      onClick={() => {
                        setDeletingId(t.id)
                        setDeleteError(null)
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Halaman {currentPage} dari {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal Tambah / Ubah */}
      {openForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setOpenForm(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingId ? 'Ubah' : 'Tambah'}{' '}
                {watchedFormType === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </h3>
              <button
                onClick={() => setOpenForm(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {formError && (
                <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                  {formError}
                </div>
              )}

              {mode === 'all' && !editingId && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      form.setValue('type', 'income')
                      form.setValue('category_id', '')
                    }}
                    className={`py-2 rounded-lg text-sm font-semibold border transition-colors ${
                      watchedFormType === 'income'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    + Pemasukan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      form.setValue('type', 'expense')
                      form.setValue('category_id', '')
                    }}
                    className={`py-2 rounded-lg text-sm font-semibold border transition-colors ${
                      watchedFormType === 'expense'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    - Pengeluaran
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {watchedFormType === 'income'
                      ? 'Masuk ke Sumber Dana'
                      : 'Ambil dari Sumber Dana'}
                  </label>
                  <select
                    {...form.register('account_id')}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Pilih sumber dana</option>
                    {accounts
                      .filter((a) => a.is_active || a.id === watchedAccountId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type === 'wallet' ? 'Dompet' : 'Rekening'})
                        </option>
                      ))}
                  </select>
                  {selectedAccount && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Saldo saat ini:{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {formatRupiah(selectedAccount.balance)}
                      </strong>
                    </p>
                  )}
                  {form.formState.errors.account_id && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.account_id.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Kategori
                    </label>
                    <Link
                      href="/kategori"
                      className="text-xs text-primary hover:underline"
                    >
                      + Kelola
                    </Link>
                  </div>
                  <select
                    {...form.register('category_id')}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    <option value="">Pilih kategori</option>
                    {formCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.category_id && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.category_id.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Jumlah Nominal
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
                    Rp
                  </span>
                  <input
                    {...form.register('amount', {
                      onChange: (e) => {
                        form.setValue('amount', maskRupiah(e.target.value), {
                          shouldValidate: true,
                        })
                      },
                    })}
                    type="text"
                    inputMode="numeric"
                    maxLength={19}
                    placeholder="0"
                    className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-base font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                {form.formState.errors.amount && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.amount.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Tanggal (WIB)
                  </label>
                  <input
                    {...form.register('tgl')}
                    type="date"
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {form.formState.errors.tgl && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.tgl.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Jam (WIB)
                  </label>
                  <input
                    {...form.register('jam')}
                    type="time"
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {form.formState.errors.jam && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.jam.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Catatan (Opsional)
                </label>
                <input
                  {...form.register('note')}
                  type="text"
                  maxLength={255}
                  placeholder={
                    watchedFormType === 'income'
                      ? 'Contoh: Gaji bulan November / Bonus proyek'
                      : 'Contoh: Makan siang / Belanja bulanan'
                  }
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {form.formState.errors.note && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.note.message}
                  </p>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenForm(false)}
                  className="flex-1 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 py-2.5 rounded-lg text-sm font-semibold text-white shadow-sm disabled:opacity-60 transition-colors ${
                    watchedFormType === 'income'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting
                    ? 'Menyimpan...'
                    : editingId
                    ? 'Simpan Perubahan'
                    : watchedFormType === 'income'
                    ? 'Simpan Pemasukan'
                    : 'Simpan Pengeluaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deletingId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setDeletingId(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
              Hapus Transaksi?
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Data transaksi ini akan dihapus permanen dan saldo sumber dana terkait
              akan disesuaikan otomatis.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeletingId(null)}
                className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 py-2 rounded-lg bg-destructive text-sm font-semibold text-white hover:bg-destructive/90"
              >
                Ya, Hapus
              </button>
            </div>
            {deleteError && (
              <p className="mt-3 text-xs text-destructive">{deleteError}</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function SummaryMiniCard({
  title,
  value,
  sub,
  tone,
  icon,
}: {
  title: string
  value: string
  sub: string
  tone: 'emerald' | 'rose' | 'blue' | 'purple' | 'amber'
  icon: React.ReactNode
}) {
  const toneClass: Record<string, string> = {
    emerald:
      'bg-emerald-50/70 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-900/60 dark:text-emerald-300',
    rose: 'bg-rose-50/70 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-900/60 dark:text-rose-300',
    blue: 'bg-blue-50/70 border-blue-200 text-blue-800 dark:bg-blue-950/30 dark:border-blue-900/60 dark:text-blue-300',
    purple:
      'bg-purple-50/70 border-purple-200 text-purple-800 dark:bg-purple-950/30 dark:border-purple-900/60 dark:text-purple-300',
    amber:
      'bg-amber-50/70 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-900/60 dark:text-amber-300',
  }

  return (
    <div className={`rounded-xl border p-4 ${toneClass[tone]}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider opacity-80">
          {title}
        </span>
        {icon}
      </div>
      <p className="mt-2 text-lg font-bold truncate">{value}</p>
      <p className="mt-0.5 text-xs opacity-75 truncate">{sub}</p>
    </div>
  )
}
