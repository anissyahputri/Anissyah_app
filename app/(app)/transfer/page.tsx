'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  formatRupiah,
  formatTanggal,
  maskRupiah,
  unmaskRupiah,
  todayWIB,
  nowWIBTime,
} from '@/lib/format'
import { createTransfer, deleteTransferByRef } from '@/lib/actions/transfers'
import {
  ArrowLeftRight,
  ArrowRight,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Wallet,
} from 'lucide-react'

interface AccountItem {
  id: string
  name: string
  type: string
  bank_name: string | null
  purpose: string
  is_active: boolean
  balance: number
}

interface TransferHistoryRow {
  refCode: string
  occurred_at: string
  fromAccount: string
  toAccount: string
  amount: number
  note: string
}

export default function TransferPage() {
  const [accounts, setAccounts] = useState<AccountItem[]>([])
  const [history, setHistory] = useState<TransferHistoryRow[]>([])
  const [loading, setLoading] = useState(true)

  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [amountStr, setAmountStr] = useState('')
  const [feeStr, setFeeStr] = useState('')
  const [tgl, setTgl] = useState(todayWIB())
  const [jam, setJam] = useState(nowWIBTime())
  const [note, setNote] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [deletingRef, setDeletingRef] = useState<string | null>(null)

  const supabase = useMemo(() => createClient(), [])

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [accRes, txRes] = await Promise.all([
      supabase
        .from('account_balances')
        .select('*')
        .order('name', { ascending: true }),
      supabase
        .from('transactions')
        .select('id, type, amount, occurred_at, note, accounts(name)')
        .ilike('note', '[TRANSFER#%')
        .order('occurred_at', { ascending: false }),
    ])

    const accRows: AccountItem[] = (accRes.data ?? []).map((a: any) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      bank_name: a.bank_name,
      purpose: a.purpose,
      is_active: Boolean(a.is_active),
      balance: Number(a.balance || 0),
    }))
    setAccounts(accRows)

    const active = accRows.filter((a) => a.is_active)
    setFromId((prev) => prev || active[0]?.id || '')
    setToId((prev) => prev || active[1]?.id || '')

    // Kelompokkan pasangan transaksi berdasarkan kode referensi [TRANSFER#XXXXXX]
    const grouped = new Map<string, Partial<TransferHistoryRow>>()
    ;(txRes.data ?? []).forEach((t: any) => {
      const rawNote = String(t.note || '')
      const match = rawNote.match(/^\[TRANSFER#([A-Z0-9]+)\]\s*(.*)$/)
      if (!match) return
      const refCode = match[1]
      const rest = match[2]
      const accName = Array.isArray(t.accounts)
        ? t.accounts[0]?.name || '-'
        : t.accounts?.name || '-'

      const item: Partial<TransferHistoryRow> = grouped.get(refCode) || {
        refCode,
        occurred_at: t.occurred_at,
        amount: Number(t.amount || 0),
        note: '',
      }
      if (t.type === 'expense') {
        item.fromAccount = accName
        const parts = rest.split(' — ')
        item.note = parts.slice(1).join(' — ')
      } else {
        item.toAccount = accName
      }
      grouped.set(refCode, item)
    })

    const list: TransferHistoryRow[] = Array.from(grouped.values()).map((g) => ({
      refCode: g.refCode || '',
      occurred_at: g.occurred_at || new Date().toISOString(),
      fromAccount: g.fromAccount || '-',
      toAccount: g.toAccount || '-',
      amount: g.amount || 0,
      note: g.note || '',
    }))
    setHistory(list)
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const activeAccounts = accounts.filter((a) => a.is_active)
  const fromAcc = activeAccounts.find((a) => a.id === fromId)
  const toAcc = activeAccounts.find((a) => a.id === toId)
  const parsedAmount = unmaskRupiah(amountStr)
  const parsedFee = unmaskRupiah(feeStr)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (!fromId || !toId) {
      setError('Pilih sumber dana asal dan tujuan.')
      return
    }
    if (fromId === toId) {
      setError('Sumber dana asal dan tujuan tidak boleh sama.')
      return
    }
    if (parsedAmount <= 0) {
      setError('Nominal transfer harus lebih dari Rp 0.')
      return
    }

    setSubmitting(true)
    const res = await createTransfer({
      from_account_id: fromId,
      to_account_id: toId,
      amount: parsedAmount,
      admin_fee: parsedFee,
      tgl,
      jam,
      note,
    })
    setSubmitting(false)

    if (res.error) {
      setError(res.error)
      return
    }

    setSuccessMsg(
      `Berhasil memindahkan ${formatRupiah(parsedAmount)} dari ${fromAcc?.name} ke ${toAcc?.name}.`
    )
    setAmountStr('')
    setFeeStr('')
    setNote('')
    await fetchData()
  }

  const handleDelete = async (refCode: string) => {
    setDeletingRef(refCode)
    const res = await deleteTransferByRef(refCode)
    setDeletingRef(null)
    if (res.error) {
      setError(res.error)
      return
    }
    await fetchData()
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400">
            <ArrowLeftRight className="h-5 w-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Transfer Antar Sumber Dana
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Pindahkan saldo antar Dompet, Rekening Harian, Dana Darurat, maupun Tabungan tanpa mengacaukan laporan pemasukan/pengeluaran murni.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form Transfer */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm h-fit">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            Buat Transfer Baru
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Dari Sumber Dana (Asal)
              </label>
              <select
                value={fromId}
                onChange={(e) => setFromId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Pilih sumber asal</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {formatRupiah(a.balance)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Ke Sumber Dana (Tujuan)
              </label>
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">Pilih sumber tujuan</option>
                {activeAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} — {formatRupiah(a.balance)}
                  </option>
                ))}
              </select>
            </div>

            {/* Simulasi Saldo Sesudah Transfer */}
            {fromAcc && toAcc && fromAcc.id !== toAcc.id && parsedAmount > 0 && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/70 p-3 text-xs space-y-1.5 border border-slate-200 dark:border-slate-700">
                <p className="font-semibold text-slate-700 dark:text-slate-300">
                  Estimasi Saldo Setelah Transfer:
                </p>
                <div className="flex justify-between">
                  <span>{fromAcc.name}:</span>
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {formatRupiah(fromAcc.balance - parsedAmount - parsedFee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>{toAcc.name}:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatRupiah(toAcc.balance + parsedAmount)}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Nominal Transfer
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={amountStr}
                  onChange={(e) => setAmountStr(maskRupiah(e.target.value))}
                  placeholder="0"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-base font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Biaya Admin Bank (Opsional)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={feeStr}
                  onChange={(e) => setFeeStr(maskRupiah(e.target.value))}
                  placeholder="0 (contoh: 2.500 untuk BI-Fast)"
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={tgl}
                  onChange={(e) => setTgl(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Jam
                </label>
                <input
                  type="time"
                  value={jam}
                  onChange={(e) => setJam(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                maxLength={180}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: Sisihkan dana darurat / Tarik tunai ATM"
                className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || activeAccounts.length < 2}
              className="w-full py-2.5 rounded-lg bg-primary text-sm font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Memproses Transfer...' : 'Proses Transfer Dana'}
            </button>
            {activeAccounts.length < 2 && !loading && (
              <p className="text-xs text-amber-600 text-center">
                Dibutuhkan minimal 2 sumber dana aktif untuk melakukan transfer.
              </p>
            )}
          </form>
        </div>

        {/* Riwayat Transfer */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Riwayat Transfer Dana
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Menghapus transfer akan mengembalikan saldo kedua sumber dana secara otomatis.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {history.length} riwayat
            </span>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Memuat riwayat transfer...
            </p>
          ) : history.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Wallet className="h-8 w-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Belum ada riwayat transfer antar sumber dana.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {history.map((item) => (
                <div
                  key={item.refCode}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <span>{item.fromAccount}</span>
                      <ArrowRight className="h-4 w-4 text-primary" />
                      <span>{item.toAccount}</span>
                      <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                        #{item.refCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {formatTanggal(item.occurred_at)}
                      {item.note ? ` · ${item.note}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <span className="text-sm font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      {formatRupiah(item.amount)}
                    </span>
                    <button
                      onClick={() => handleDelete(item.refCode)}
                      disabled={deletingRef === item.refCode}
                      className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline disabled:opacity-50"
                      title="Batalkan & hapus transfer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deletingRef === item.refCode ? 'Menghapus...' : 'Batalkan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
