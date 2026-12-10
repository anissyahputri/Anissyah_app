'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatRupiah } from '@/lib/format'
import {
  createAccount,
  updateAccount,
  deleteAccount,
  toggleAccountStatus,
  type AccountFormValues,
} from '@/lib/actions/accounts'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Plus, X, Search, Pencil, Trash2 } from 'lucide-react'

const PURPOSE_LABEL: Record<string, string> = {
  general: 'Umum (harian)',
  emergency: 'Dana Darurat',
  savings: 'Tabungan',
  investment: 'Investasi',
}
const TYPE_LABEL: Record<string, string> = {
  wallet: 'Dompet',
  bank: 'Rekening / Bank',
}

interface AccountRow {
  id: string
  name: string
  type: string
  bank_name: string | null
  purpose: string
  initial_balance: number
  is_active: boolean
  balance: number
}

export default function SumberDanaPage() {
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [loading, setLoading] = useState(true)
  const [openForm, setOpenForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const supabase = createClient()

  const fetchAccounts = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase.from('account_balances').select('*')
    const rows = (data ?? []) as AccountRow[]
    setAccounts(rows)
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchAccounts()
  }, [fetchAccounts])

  const formSchema = z.object({
    name: z.string().min(1, 'Nama wajib diisi').max(60, 'Maksimal 60 karakter'),
    type: z.enum(['wallet', 'bank']),
    bank_name: z.string().optional().or(z.literal('')),
    purpose: z.enum(['general', 'emergency', 'savings', 'investment']),
    initial_balance: z
      .string()
      .refine((v) => /^\d*$/.test(v), 'Saldo awal harus angka')
      .transform((v) => (v === '' ? 0 : Number(v)))
      .refine((n) => n >= 0, 'Saldo awal tidak boleh negatif'),
  })

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      type: 'wallet',
      bank_name: '',
      purpose: 'general',
      initial_balance: '0',
    },
  })

  const onSubmit = async (values: AccountFormValues) => {
    setFormError(null)
    if (editingId) {
      const res = await updateAccount(editingId, values)
      if (res.error) {
        setFormError((res.error as any)?._form?.[0] || 'Gagal menambah')
        return
      }
      setEditingId(null)
    } else {
      const res = await createAccount(values)
      if (res.error) {
        setFormError((res.error as any)?._form?.[0] || 'Gagal menambah')
        return
      }
    }
    setOpenForm(false)
    form.reset({
      name: '',
      type: 'wallet',
      bank_name: '',
      purpose: 'general',
      initial_balance: '0',
    })
    await fetchAccounts()
  }

  const handleToggle = async (id: string, current: boolean) => {
    const res = await toggleAccountStatus(id, !current)
    if (res.error) {
      setDeleteError(res.error)
      return
    }
    await fetchAccounts()
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setDeleteError(null)
    const res = await deleteAccount(deletingId)
    if (res.error) {
      setDeleteError(res.error)
      return
    }
    setDeletingId(null)
    await fetchAccounts()
  }

  const handleEdit = (a: AccountRow) => {
    setEditingId(a.id)
    form.reset({
      name: a.name,
      type: a.type as any,
      bank_name: a.bank_name || '',
      purpose: a.purpose as any,
      initial_balance: String(a.initial_balance || 0),
    })
    setOpenForm(true)
  }

  const filtered = accounts.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Sumber Dana
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Kelola dompet dan rekening bank. Saldo dihitung otomatis dari transaksi.
          </p>
        </div>
        <button
          onClick={() => {
            form.reset({
              name: '',
              type: 'wallet',
              bank_name: '',
              purpose: 'general',
              initial_balance: '0',
            })
            setEditingId(null)
            setFormError(null)
            setOpenForm(true)
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 transition-all hover:bg-[#1D4ED8] hover:shadow-xl"
        >
          <Plus className="h-4 w-4" />
          Tambah Sumber Dana
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          placeholder="Cari nama sumber dana..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-4 focus:ring-[#2563EB]/15 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_14px_40px_-24px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#13234A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70">
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Nama</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Tipe</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase text-slate-500">Peruntukan</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">Saldo</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-slate-500">Status</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center text-sm text-slate-500 dark:text-slate-400">
                    Belum ada sumber dana
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id} className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${!a.is_active ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-white">
                      {a.name}
                      {a.type === 'bank' && a.bank_name && (
                        <span className="ml-2 text-xs font-normal text-slate-500">({a.bank_name})</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-white">{TYPE_LABEL[a.type]}</td>
                    <td className="px-4 py-3 text-sm text-slate-900 dark:text-white">{PURPOSE_LABEL[a.purpose]}</td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-slate-900 dark:text-white">{formatRupiah(a.balance)}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleToggle(a.id, a.is_active)}
                        className="relative h-7 w-14 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2"
                        aria-label="Toggle status"
                      >
                        <span
                          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            a.is_active ? 'left-1' : 'left-6'
                          }`}
                        />
                        <span
                          className={`absolute top-1 h-7 w-14 rounded-full transition-colors ${
                            a.is_active ? 'bg-[#16A34A]' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleEdit(a)} className="mr-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline">
                        <Pencil className="h-4 w-4" />
                        Ubah
                      </button>
                      {!a.is_active ? (
                        <button onClick={() => { setDeletingId(a.id); setDeleteError(null) }} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#EF4444] hover:underline">
                          <Trash2 className="h-4 w-4" />
                          Hapus
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Nonaktifkan dulu</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {openForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setOpenForm(false)}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#13234A]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{editingId ? 'Ubah' : 'Tambah'} Sumber Dana</h3>
              <button onClick={() => setOpenForm(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
                  {formError}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Nama</label>
                <input
                  {...form.register('name')}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  placeholder="Contoh: Dompet, BCA Utama"
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-[#EF4444]">{form.formState.errors.name?.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Tipe</label>
                  <select
                    {...form.register('type')}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="wallet">Dompet</option>
                    <option value="bank">Rekening / Bank</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Peruntukan</label>
                  <select
                    {...form.register('purpose')}
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="general">Umum (harian)</option>
                    <option value="emergency">Dana Darurat</option>
                    <option value="savings">Tabungan</option>
                    <option value="investment">Investasi</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Nama Bank (jika Rekening)</label>
                <input
                  {...form.register('bank_name')}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  placeholder="Contoh: BCA"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Saldo Awal (Rp)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">Rp</span>
                  <input
                    {...form.register('initial_balance')}
                    type="text"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-base font-semibold text-slate-900 outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/30 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    placeholder="0"
                  />
                </div>
                {form.formState.errors.initial_balance && (
                  <p className="text-xs text-[#EF4444]">{form.formState.errors.initial_balance?.message}</p>
                )}
              </div>

              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setOpenForm(false)}
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 transition-colors hover:bg-[#1D4ED8]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setDeletingId(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#13234A]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Hapus Sumber Dana?</h3>
              <button onClick={() => setDeletingId(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-6 text-sm text-slate-500 dark:text-slate-400">
              Sumber dana yang sudah memiliki transaksi tidak dapat dihapus.
            </p>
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
