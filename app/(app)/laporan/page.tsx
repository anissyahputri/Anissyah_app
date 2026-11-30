'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  formatRupiah,
  formatTanggal,
  todayWIB,
  toWIBYearMonth,
  isTransferTx,
} from '@/lib/format'
import { downloadCSV } from '@/lib/csv'
import { FileSpreadsheet, Download, Printer } from 'lucide-react'

const MONTH_LABELS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

interface RawTx {
  id: string
  type: 'income' | 'expense'
  amount: number
  occurred_at: string
  note: string | null
  kategori: string
  sumber: string
}

export default function LaporanPage() {
  const [selectedYear, setSelectedYear] = useState<string>(todayWIB().slice(0, 4))
  const [transactions, setTransactions] = useState<RawTx[]>([])
  const [loading, setLoading] = useState(true)

  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const { data } = await supabase
        .from('transactions')
        .select('id, type, amount, occurred_at, note, categories(name), accounts(name)')
        .order('occurred_at', { ascending: false })

      setTransactions(
        (data ?? []).map((t: any) => ({
          id: t.id,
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
    }
    load()
  }, [supabase])

  const years = useMemo(() => {
    const set = new Set<string>([todayWIB().slice(0, 4)])
    transactions.forEach((t) => set.add(toWIBYearMonth(t.occurred_at).slice(0, 4)))
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [transactions])

  const yearPureTx = useMemo(
    () =>
      transactions.filter(
        (t) =>
          !isTransferTx(t) &&
          toWIBYearMonth(t.occurred_at).startsWith(selectedYear)
      ),
    [transactions, selectedYear]
  )

  const monthlyRecap = useMemo(() => {
    return MONTH_LABELS.map((label, idx) => {
      const mStr = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`
      const rows = yearPureTx.filter((t) => toWIBYearMonth(t.occurred_at) === mStr)
      const income = rows
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0)
      const expense = rows
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0)
      const net = income - expense
      const ratio = income > 0 ? Math.round((net / income) * 100) : 0
      return { monthIndex: idx + 1, label, income, expense, net, ratio, count: rows.length }
    })
  }, [yearPureTx, selectedYear])

  const totalYearIncome = monthlyRecap.reduce((s, m) => s + m.income, 0)
  const totalYearExpense = monthlyRecap.reduce((s, m) => s + m.expense, 0)
  const totalYearNet = totalYearIncome - totalYearExpense

  const handleExportYearCSV = () => {
    downloadCSV(
      `laporan-tahunan-${selectedYear}.csv`,
      ['Bulan', 'Pemasukan (Rp)', 'Pengeluaran (Rp)', 'Selisih Bersih (Rp)', 'Rasio Tabungan (%)'],
      monthlyRecap.map((m) => [m.label, m.income, m.expense, m.net, `${m.ratio}%`])
    )
  }

  const handleExportAllTransactionsCSV = () => {
    downloadCSV(
      `detail-transaksi-${selectedYear}.csv`,
      ['Tanggal (WIB)', 'Tipe', 'Kategori', 'Sumber Dana', 'Nominal (Rp)', 'Catatan'],
      yearPureTx.map((t) => [
        formatTanggal(t.occurred_at),
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.kategori,
        t.sumber,
        t.amount,
        t.note || '',
      ])
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-400">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Laporan & Ekspor Keuangan
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Rekapitulasi laba/rugi arus kas bulanan dalam setahun, siap dicetak atau diunduh ke Excel (CSV).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-medium text-slate-900 dark:text-white"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                Tahun {y}
              </option>
            ))}
          </select>

          <button
            onClick={handleExportYearCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            CSV Rekap Bulanan
          </button>

          <button
            onClick={handleExportAllTransactionsCSV}
            disabled={yearPureTx.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            CSV Detail Transaksi
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary/90"
          >
            <Printer className="h-4 w-4" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Ringkasan Tahunan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-300">
            Total Pemasukan {selectedYear}
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-900 dark:text-emerald-200">
            {formatRupiah(totalYearIncome)}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-rose-700 dark:text-rose-300">
            Total Pengeluaran {selectedYear}
          </p>
          <p className="mt-1 text-xl font-bold text-rose-900 dark:text-rose-200">
            {formatRupiah(totalYearExpense)}
          </p>
        </div>
        <div className="rounded-xl border border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-blue-700 dark:text-blue-300">
            Surplus / Defisit Bersih {selectedYear}
          </p>
          <p className="mt-1 text-xl font-bold text-blue-900 dark:text-blue-200">
            {formatRupiah(totalYearNet)}
          </p>
        </div>
      </div>

      {/* Tabel Rekapitulasi Bulanan */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-x-auto">
        <table className="w-full text-left min-w-[640px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800">
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase">
                Bulan
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-center">
                Jml Transaksi
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Pemasukan
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Pengeluaran
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Arus Kas Bersih
              </th>
              <th className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase text-right">
                Rasio Sisa
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                  Menyiapkan laporan...
                </td>
              </tr>
            ) : (
              monthlyRecap.map((m) => (
                <tr
                  key={m.monthIndex}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-white">
                    {m.label} {selectedYear}
                  </td>
                  <td className="px-4 py-3 text-sm text-center text-slate-500">
                    {m.count}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-right text-emerald-600 dark:text-emerald-400">
                    {formatRupiah(m.income)}
                  </td>
                  <td className="px-4 py-3 text-sm font-medium text-right text-rose-600 dark:text-rose-400">
                    {formatRupiah(m.expense)}
                  </td>
                  <td
                    className={`px-4 py-3 text-sm font-semibold text-right ${
                      m.net >= 0
                        ? 'text-slate-900 dark:text-white'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatRupiah(m.net)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right text-slate-600 dark:text-slate-300">
                    {m.income > 0 ? `${m.ratio}%` : '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100/80 dark:bg-slate-800 font-bold border-t-2 border-slate-300 dark:border-slate-700">
              <td className="px-4 py-3 text-sm text-slate-900 dark:text-white">
                TOTAL TAHUN {selectedYear}
              </td>
              <td className="px-4 py-3 text-sm text-center text-slate-700 dark:text-slate-300">
                {yearPureTx.length}
              </td>
              <td className="px-4 py-3 text-sm text-right text-emerald-700 dark:text-emerald-400">
                {formatRupiah(totalYearIncome)}
              </td>
              <td className="px-4 py-3 text-sm text-right text-rose-700 dark:text-rose-400">
                {formatRupiah(totalYearExpense)}
              </td>
              <td className="px-4 py-3 text-sm text-right text-slate-900 dark:text-white">
                {formatRupiah(totalYearNet)}
              </td>
              <td className="px-4 py-3 text-sm text-right text-slate-700 dark:text-slate-300">
                {totalYearIncome > 0
                  ? `${Math.round((totalYearNet / totalYearIncome) * 100)}%`
                  : '-'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}
