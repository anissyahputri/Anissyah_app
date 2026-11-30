'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { formatRupiah, maskRupiah, unmaskRupiah } from '@/lib/format'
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
import { Plus, Trash2, Edit3, X, Search } from 'lucide-react'

const PURPOSE_LABEL: Record<string, string> = {
  general: 'Umum (harian)',
  emergency: 'Dana Darurat',
  savings: 'Tabungan',
  investment: 'Investasi',
}
const TYPE_LABEL: Record<string, string> = {
  wallet: 'Dompet',
  bank: 'Rekening/Bank',
}

interface AccountRow {
  id: string
  name: string
  type: 'wallet' | 'bank'
  bank_name: string | null
  purpose: 'general' | 'emergency' | 'savings' | 'investment'
  initial_balance: number
  is_active: boolean
  balance: number
}

const formSchema = z.object({
  name: z.string().min(1, 'Nama wajib diisi').max(60, 'Maksimal 60 karakter'),
  type: z.enum(['wallet', 'bank']),
  bank_name: z.string().optional().or(z.literal('')),
  purpose: z.enum(['general', 'emergency', 'savings', 'investment']),
  initial_balance: z.string(),
})

type FormFields = z.infer<typeof formSchema>

export default function SumberDanaPage() {
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [loading, setLoading] = useState(true)
  const [openForm, setOpenForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const supabase = useMemo(() => createClient(), [])

  const fetchAccounts = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('account_balances')
      .select('*')
      .order('name', { ascending: true })
    const rows = (data ?? []).map((r: any) => ({
      ...r,
      initial_balance: Number(r.initial_balance || 0),
      balance: Number(r.balance || 0),
    })) as AccountRow[]
    setAccounts(rows)
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchAccounts()
  }, [fetchAccounts])

  const form = useForm<FormFields>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      type: 'wallet',
      bank_name: '',
      purpose: 'general',
      initial_balance: '0',
    },
  })

  const onSubmit = async (values: FormFields) => {
    setFormError(null)
    const payload: AccountFormValues = {
      name: values.name,
      type: values.type,
      bank_name: values.bank_name,
      purpose: values.purpose,
      initial_balance: unmaskRupiah(values.initial_balance),
    }

    const res = editingId
      ? await updateAccount(editingId, payload)
      : await createAccount(payload)

    if (res.error) {
      const errObj = res.error as Record<string, string[] | undefined>
      setFormError(
        errObj._form?.[0] || Object.values(errObj).flat()[0] || 'Gagal menyimpan'
      )
      return
    }

    setEditingId(null)
    setOpenForm(false)
    await fetchAccounts()
  }

  const handleToggle = async (id: string, current: boolean) => {
    await toggleAccountStatus(id, !current)
    await fetchAccounts()
  }

  const handleDelete = async () => {
    if (!deletingId) return
    setDeleteError(null)
    const res = await deleteAccount(deletingId)
    if (res.error) {
      setDeleteError(typeof res.error === 'string' ? res.error : 'Gagal menghapus')
      return
    }
    setDeletingId(null)
    await fetchAccounts()
  }

  const handleEdit = (a: AccountRow) => {
    setEditingId(a.id)
    setFormError(null)
    form.reset({
      name: a.name,
      type: a.type,
      bank_name: a.bank_name || '',
      purpose: a.purpose,
      initial_balance: maskRupiah(String(a.initial_balance || 0)),
    })
    setOpenForm(true)
  }

  const filtered = accounts.filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Sumber Dana
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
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
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Tambah Sumber Dana
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          placeholder="Cari nama sumber dana..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-x-auto">
        <table className="w-full text-left min-w-[640px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800">
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Nama
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Tipe
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Peruntukan
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Saldo Saat Ini
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-center">
                Status
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                  Memuat sumber dana...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  Belum ada sumber dana
                </td>
              </tr>
            ) : (
              filtered.map((a) => (
                <tr
                  key={a.id}
                  className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                    !a.is_active ? 'opacity-60' : ''
                  }`}
                >
                  <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-white">
                    {a.name}
                    {a.type === 'bank' && a.bank_name && (
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        ({a.bank_name})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                    {TYPE_LABEL[a.type]}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                    {PURPOSE_LABEL[a.purpose]}
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold text-right text-slate-900 dark:text-white">
                    {formatRupiah(a.balance)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggle(a.id, a.is_active)}
                      className={`inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        a.is_active
                          ? 'bg-emerald-500'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          a.is_active ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      onClick={() => handleEdit(a)}
                      className="text-xs font-medium text-primary hover:underline mr-3"
                    >
                      <Edit3 className="h-3.5 w-3.5 inline mr-1" />
                      Ubah
                    </button>
                    {!a.is_active ? (
                      <button
                        onClick={() => {
                          setDeletingId(a.id)
                          setDeleteError(null)
                        }}
                        className="text-xs font-medium text-destructive hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5 inline mr-1" />
                        Hapus
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Aktif</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {openForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setOpenForm(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editingId ? 'Ubah' : 'Tambah'} Sumber Dana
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

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Sumber Dana
                </label>
                <input
                  {...form.register('name')}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                  placeholder="Contoh: Dompet Tunai, BCA Utama"
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Tipe
                  </label>
                  <select
                    {...form.register('type')}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="wallet">Dompet</option>
                    <option value="bank">Rekening / Bank</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Peruntukan
                  </label>
                  <select
                    {...form.register('purpose')}
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                  >
                    <option value="general">Umum (harian)</option>
                    <option value="emergency">Dana Darurat</option>
                    <option value="savings">Tabungan</option>
                    <option value="investment">Investasi</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Bank (jika Rekening)
                </label>
                <input
                  {...form.register('bank_name')}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                  placeholder="Contoh: BCA, BRI, Mandiri"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Saldo Awal (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    Rp
                  </span>
                  <input
                    {...form.register('initial_balance', {
                      onChange: (e) => {
                        form.setValue('initial_balance', maskRupiah(e.target.value))
                      },
                    })}
                    type="text"
                    inputMode="numeric"
                    className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm font-semibold text-slate-900 dark:text-white"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenForm(false)}
                  className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary/90"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
              Hapus Sumber Dana?
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Sumber dana yang sudah memiliki transaksi tidak dapat dihapus.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeletingId(null)}
                className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 py-2 rounded-lg bg-destructive text-sm font-semibold text-white hover:bg-destructive/90"
              >
                Hapus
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
