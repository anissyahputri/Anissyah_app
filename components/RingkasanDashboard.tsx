'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { formatRupiah, formatTanggal } from '@/lib/format'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  ChevronRight,
  Plus,
  CalendarRange,
  Target,
  AlertTriangle,
  Sparkles,
  CreditCard,
} from 'lucide-react'

export interface SaldoSumberDana {
  id: string
  name: string
  type: string
  purpose: string
  is_active: boolean
  initial_balance: number
  balance: number
}

export interface TransaksiItem {
  id: string
  type: 'income' | 'expense' | 'transfer'
  amount: number
  occurred_at: string
  note: string | null
  kategori: string
  sumber: string
}

export interface AnggaranItem {
  id: string
  name: string
  limit: number
  spent: number
}

export interface TargetItem {
  id: string
  name: string
  target_amount: number
  current_amount: number
  deadline: string | null
}

type PeriodeKey = 'this_month' | 'last_month' | 'last_3_months' | 'this_year' | 'all'

const PERIODE_OPTIONS: { key: PeriodeKey; label: string }[] = [
  { key: 'this_month', label: 'Bulan Ini' },
  { key: 'last_month', label: 'Bulan Lalu' },
  { key: 'last_3_months', label: '3 Bulan Terakhir' },
  { key: 'this_year', label: 'Tahun Ini' },
  { key: 'all', label: 'Semua Waktu' },
]

export function RingkasanDashboard({
  userName,
  totalSaldo,
  danaDarurat,
  danaTabungan,
  danaInvestasi,
  saldoSumberDana,
  transaksiList,
  anggaranList,
  targetList,
}: {
  userName: string
  totalSaldo: number
  danaDarurat: number
  danaTabungan: number
  danaInvestasi: number
  saldoSumberDana: SaldoSumberDana[]
  transaksiList: TransaksiItem[]
  anggaranList: AnggaranItem[]
  targetList: TargetItem[]
}) {
  const [periode, setPeriode] = useState<PeriodeKey>('this_month')

  const filteredTransactions = useMemo(() => {
    const now = new Date()
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)
    const startOf3Months = new Date(now.getFullYear(), now.getMonth() - 2, 1)
    const startOfThisYear = new Date(now.getFullYear(), 0, 1)

    return transaksiList.filter((t) => {
      const txDate = new Date(t.occurred_at)
      if (periode === 'this_month') return txDate >= startOfThisMonth
      if (periode === 'last_month') return txDate >= startOfLastMonth && txDate <= endOfLastMonth
      if (periode === 'last_3_months') return txDate >= startOf3Months
      if (periode === 'this_year') return txDate >= startOfThisYear
      return true
    })
  }, [transaksiList, periode])

  const { pemasukan, pengeluaran, arusKas } = useMemo(() => {
    const inc = filteredTransactions
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0)
    const exp = filteredTransactions
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + t.amount, 0)
    return {
      pemasukan: inc,
      pengeluaran: exp,
      arusKas: inc - exp,
    }
  }, [filteredTransactions])

  const monthlyChart = useMemo(() => {
    const now = new Date()
    const months: {
      key: string
      label: string
      income: number
      expense: number
    }[] = []

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = d.toLocaleDateString('id-ID', { month: 'short' })
      months.push({ key, label, income: 0, expense: 0 })
    }

    transaksiList.forEach((t) => {
      const d = new Date(t.occurred_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const found = months.find((m) => m.key === key)
      if (found) {
        if (t.type === 'income') found.income += t.amount
        if (t.type === 'expense') found.expense += t.amount
      }
    })

    const maxVal = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)))

    return { months, maxVal }
  }, [transaksiList])

  const periodeLabel =
    PERIODE_OPTIONS.find((p) => p.key === periode)?.label ?? 'Bulan Ini'

  return (
    <div className="space-y-6">
      {/* Banner Sapaan Biru Elektrik */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] to-[#3B82F6] p-6 text-white shadow-[0_18px_40px_-15px_rgba(37,99,235,0.55)]">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute bottom-0 right-1/3 h-32 w-32 rounded-full bg-sky-300/20 blur-xl" />

        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-50 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              ANISORA · Smart Personal Finance
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Halo, {userName}!
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              Pantau saldo aktif, arus kas, anggaran, dan target tabunganmu dalam satu dashboard biru terpadu.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/pemasukan"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#1E3A8A] shadow-md transition-all hover:bg-blue-50"
            >
              <Plus className="h-4 w-4 text-[#2563EB]" />
              Pemasukan
            </Link>
            <Link
              href="/pengeluaran"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/35 bg-blue-950/35 px-4 py-2.5 text-sm font-bold text-white backdrop-blur-sm transition-all hover:bg-blue-950/55"
            >
              <Plus className="h-4 w-4" />
              Pengeluaran
            </Link>
          </div>
        </div>
      </div>

      {/* Filter Periode */}
      <div className="flex flex-col gap-3 rounded-2xl border border-blue-200/90 bg-white/90 p-3.5 shadow-sm backdrop-blur-sm dark:border-blue-900/70 dark:bg-[#10203F] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 px-1 text-xs font-bold uppercase tracking-wider text-[#1E3A8A] dark:text-blue-300">
          <CalendarRange className="h-4 w-4 text-[#2563EB]" />
          Filter Periode Data:
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PERIODE_OPTIONS.map((opt) => {
            const active = periode === opt.key
            return (
              <button
                key={opt.key}
                onClick={() => setPeriode(opt.key)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-md shadow-blue-600/25'
                    : 'bg-blue-50/80 text-[#1E3A8A] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Kartu Utama: Total Saldo + 3 Metrik Periode */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Kartu Total Saldo Gradasi Biru Royal */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#172554] via-[#1E40AF] to-[#2563EB] p-6 text-white shadow-[0_20px_45px_-16px_rgba(30,64,175,0.65)] lg:col-span-5">
          <div className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-sky-400/20 blur-2xl" />
          <div className="relative flex h-full flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-blue-200">
                  <Wallet className="h-4 w-4" />
                  Total Saldo Aktif
                </p>
                <span className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-blue-100">
                  {saldoSumberDana.filter((s) => s.is_active).length} Akun Aktif
                </span>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                {formatRupiah(totalSaldo)}
              </p>
              <p className="mt-1 text-xs text-blue-200">
                Gabungan seluruh dompet, rekening bank, dan e-wallet aktif.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-blue-300/20 pt-4">
              <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-sm">
                <p className="text-[10px] font-semibold uppercase text-blue-200">Darurat</p>
                <p className="mt-0.5 truncate text-xs font-extrabold text-white">
                  {formatRupiah(danaDarurat)}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-sm">
                <p className="text-[10px] font-semibold uppercase text-blue-200">Tabungan</p>
                <p className="mt-0.5 truncate text-xs font-extrabold text-white">
                  {formatRupiah(danaTabungan)}
                </p>
              </div>
              <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-sm"> <p className="text-[10px] font-semibold uppercase text-blue-200">Investasi</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}