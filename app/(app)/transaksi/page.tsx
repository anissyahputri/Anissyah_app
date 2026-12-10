'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  formatRupiah,
  formatTanggal,
  maskRupiah,
  unmaskRupiah,
} from '@/lib/format'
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
  Search,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'

const todayWIB = () => {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
  return d.toISOString().split('T')[0]
}

const nowWIBTime = () => {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
  return d.toTimeString().slice(0, 5)
}

interface Category {
  id: string
  name: string
  type: string
}

interface Account {
  id: string
  name: string
  type: string
}

interface TransactionRow {
  id: string
  type: string
  amount: number
  occurred_at: string
  note: string | null
  categories: { name: string } | null
  accounts: { name: string } | null
}

export default function TransaksiPage() {
  const [tab, setTab] = useState<'pengeluaran' | 'pemasukan'>('pengeluaran')
  const [openForm, setOpenForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const [categories, setCategories] = useState<Category[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<TransactionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [filterBulan, setFilterBulan] = useState<string>('')
  const [filterKategori, setFilterKategori] = useState<string>('all')
  const [filterSumber, setFilterSumber] = useState<string>('all')

  const [page, setPage] = useState(1)
  const PAGE_SIZE = 20

  const supabase = createClient()

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [catRes, accRes, txRes] = await Promise.all([
      supabase.from('categories').select('id, name, type').order('type', { ascending: true }).order('name', { ascending: true }),
      supabase.from('accounts').select('id, name, type').order('name', { ascending: true }),
      supabase
        .from('transactions')
        .select('id, type, amount, occurred_at, note, categories(name), accounts(name)')
        .order('occurred_at', { ascending: false }),
    ])

    setCategories(catRes.data ?? [])
    setAccounts(accRes.data ?? [])
    setTransactions((txRes.data ?? []).map((t) => ({
      id: t.id,
      type: t.type,
      amount: Number(t.amount || 0),
      occurred_at: t.occurred_at,
      note: t.note,
      categories: t.categories as any,
      accounts: t.accounts as any,
    })))
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const formSchema = z.object({
    account_id: z.string().min(1, 'Sumber dana wajib dipilih'),
    amount: z.string().min(1, 'Jumlah wajib diisi').refine(
      (v) => /^\d+$/.test(v.replace(/\./g, '')),
      'Jumlah harus berupa angka'
    ),
    category_id: z.string().min(1, 'Kategori wajib dipilih'),
    tgl: z.string().min(1, 'Tanggal wajib diisi'),
    jam: z.string().min(1, 'Jam wajib diisi'),
    note: z.string().max(255, 'Catatan maksimal 255 karakter').optional().or(z.literal('')),
  })

  const form = useForm<{
    account_id: string
    amount: string
    category_id: string
    tgl: string
    jam: string
    note: string
  }>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      account_id: '',
      amount: '',
      category_id: '',
      tgl: todayWIB(),
      jam: nowWIBTime(),
      note: '',
    },
  })

  const isExpense = tab === 'pengeluaran'

  const filteredKategori = categories.filter(
    (c) => c.type === (isExpense ? 'expense' : 'income')
  )

  const filtered = transactions.filter((t) => {
    if (t.type !== (isExpense ? 'expense' : 'income')) return false
    if (filterBulan && !t.occurred_at.startsWith(filterBulan)) return false
    if (filterKategori !== 'all' && t.categories?.name !== filterKategori) return false
    if (filterSumber !== 'all' && t.accounts?.name !== filterSumber) return false
    return true
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  const onSubmit = async (values: { account_id: string; amount: string; category_id: string; tgl: string; jam: string; note: string }) => {
    setFormError(null)
    const rawAmount = unmaskRupiah(values.amount)
    const payload: TransactionFormValues = {
      account_id: values.account_id,
      amount: rawAmount,
      category_id: values.category_id,
      tgl: values.tgl,
      jam: values.jam,
      note: values.note || undefined,
    }

    if (editingId) {
      const res = await updateTransaction(editingId, isExpense ? 'expense' : 'income', payload)
      if (res.error) {
        setFormError((res.error as any)._form?.[0] || 'Gagal mengupdate transaksi')
        return
      }
      setEditingId(null)
    } else {
      const res = await createTransaction(isExpense ? 'expense' : 'income', payload)
      if (res.error) {
        setFormError((res.error as any)._form?.[0] || 'Gagal menambah transaksi')
        return
      }
    }

    setOpenForm(false)
    form.reset({
      account_id: '',
      amount: '',
      category_id: '',
      tgl: todayWIB(),
      jam: nowWIBTime(),
      note: '',
    })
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

  const handleEdit = (t: TransactionRow) => {
    setEditingId(t.id)
    const cat = categories.find((c) => c.name === t.categories?.name)
    const acc = accounts.find((a) => a.name === t.accounts?.name)
    const [y, m, d] = t.occurred_at.slice(0, 10).split('-')
    const [hh, mm] = t.occurred_at.slice(11, 16).split(':')
    form.reset({
      account_id: acc?.id || '',
      amount: maskRupiah(String(t.amount)),
      category_id: cat?.id || '',
      tgl: `${y}-${m}-${d}`,
      jam: `${hh}:${mm}`,
      note: t.note || '',
    })
    setOpenForm(true)
  }

  const confirmDelete = (id: string) => {
    setDeletingId(id)
    setDeleteError(null)
  }

  const onAmountChange = (val: string) => {
    form.setValue('amount', maskRupiah(val), { shouldValidate: true })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            {isExpense ? 'Pengeluaran' : 'Pemasukan'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Catat dan kelola transaksi {isExpense ? 'pengeluaran' : 'pemasukan'} Anda.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <button
              onClick={() => setTab('pengeluaran')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                isExpense
                  ? 'bg-[#2563EB] text-white shadow-md shadow-[#2563EB]/30'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Pengeluaran
            </button>
            <button
              onClick={() => setTab('pemasukan')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
                !isExpense
                  ? 'bg-[#2563EB] text-white shadow-md shadow-[#2563EB]/30'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Pemasukan
            </button>
          </div>
          <button
            onClick={() => {
              form.reset({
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
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 transition-all hover:bg-[#1D4ED8] hover:shadow-xl"
          >
            <Plus className="h-4 w-4" />
            Tambah
          </button>
        </div>
      </div>

      <DialogForm
        open={openForm}
        onClose={() => setOpenForm(false)}
        isExpense={isExpense}
        form={form}
        categories={filteredKategori}
        accounts={accounts}
        onSubmit={onSubmit}
        editing={!!editingId}
        error={formError}
        today={todayWIB()}
        nowTime={nowWIBTime()}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              placeholder="Cari catatan..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500 sm:w-64"
            />
          </div>
          <select
            value={filterBulan}
            onChange={(e) => { setFilterBulan(e.target.value); setPage(1) }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="">Semua bulan</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
              <option key={m} value={String(m).padStart(2, '0')}>
                Bulan {m}
              </option>
            ))}
          </select>
          <select
            value={filterKategori}
            onChange={(e) => { setFilterKategori(e.target.value); setPage(1) }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="all">Semua kategori</option>
            {filteredKategori.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterSumber}
            onChange={(e) => { setFilterSumber(e.target.value); setPage(1) }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="all">Semua sumber dana</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>
        </div>

        <p className="text-sm text-slate-500 dark:text-slate-400">
          Menampilkan {paged.length} dari {filtered.length} transaksi
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_14px_40px_-24px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#13234A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70">
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Tanggal</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Kategori</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Sumber Dana</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500 text-right">Jumlah</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Catatan</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
                    Belum ada transaksi
                  </td>
                </tr>
              ) : (
                paged.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-white">{formatTanggal(t.occurred_at)}</td>
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-white">{t.categories?.name || '-'}</td>
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-white">{t.accounts?.name || '-'}</td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-slate-900 dark:text-white">
                      {t.type === 'income' ? (
                        <span className="text-[#16A34A]">+{formatRupiah(t.amount)}</span>
                      ) : (
                        <span className="text-[#EF4444]">-{formatRupiah(t.amount)}</span>
                      )}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-sm text-slate-500 dark:text-slate-400">{t.note || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleEdit(t)} className="mr-3 text-sm font-medium text-[#2563EB] hover:underline">
                        Ubah
                      </button>
                      <button onClick={() => confirmDelete(t.id)} className="text-sm font-medium text-[#EF4444] hover:underline">
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500 dark:text-slate-400">Halaman {currentPage} dari {totalPages}</p>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setDeletingId(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#13234A]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Hapus Transaksi?</h3>
              <button onClick={() => setDeletingId(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">Data transaksi akan dihapus permanen dan tidak dapat dikembalikan.</p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeletingId(null)}
                className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 rounded-xl bg-[#EF4444] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#EF4444]/30 transition-colors hover:bg-[#DC2626]"
              >
                Hapus
              </button>
            </div>
            {deleteError && <p className="mt-3 text-xs text-[#EF4444]">{deleteError}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

function DialogForm({
  open,
  onClose,
  isExpense,
  form,
  categories,
  accounts,
  onSubmit,
  editing,
  error,
  today,
  nowTime,
}: {
  open: boolean
  onClose: () => void
  isExpense: boolean
  form: any
  categories: any[]
  accounts: any[]
  onSubmit: (values: any) => void | Promise<void>
  editing: boolean
  error: string | null
  today: string
  nowTime: string
}) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#13234A]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            {editing ? 'Ubah' : 'Tambah'} Transaksi
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Sumber Dana</label>
              <select
                {...form.register('account_id')}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Pilih sumber dana</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.type === 'wallet' ? 'Dompet' : 'Rekening'})
                  </option>
                ))}
              </select>
              {form.formState.errors.account_id && (
                <p className="text-xs text-[#EF4444]">{form.formState.errors.account_id?.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Kategori</label>
              <select
                {...form.register('category_id')}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="">Pilih kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {form.formState.errors.category_id && (
                <p className="text-xs text-[#EF4444]">{form.formState.errors.category_id?.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Jumlah</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">Rp</span>
              <input
                {...form.register('amount', {
                  onChange: (e: any) => {
                    form.setValue('amount', e.target.value.replace(/\D/g, ''), { shouldValidate: true })
                  }
                })}
                type="text"
                maxLength="15"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-4 text-base font-semibold text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                placeholder="0"
              />
            </div>
            {form.formState.errors.amount && (
              <p className="text-xs text-[#EF4444]">{form.formState.errors.amount?.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Tanggal</label>
              <input
                {...form.register('tgl')}
                type="date"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {form.formState.errors.tgl && (
                <p className="text-xs text-[#EF4444]">{form.formState.errors.tgl?.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Jam</label>
              <input
                {...form.register('jam')}
                type="time"
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {form.formState.errors.jam && (
                <p className="text-xs text-[#EF4444]">{form.formState.errors.jam?.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Catatan</label>
            <input
              {...form.register('note')}
              type="text"
              maxLength="255"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              placeholder="Catatan (opsional)"
            />
            {form.formState.errors.note && (
              <p className="text-xs text-[#EF4444]">{form.formState.errors.note?.message}</p>
            )}
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 transition-colors hover:bg-[#1D4ED8]"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
