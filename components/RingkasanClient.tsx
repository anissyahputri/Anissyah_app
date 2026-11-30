'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  formatRupiah,
  formatTanggal,
  todayWIB,
  toWIBYearMonth,
  isTransferTx,
} from '@/lib/format'
import { hitungHealthScore, labelWarna } from '@/lib/health-score'
import { downloadCSV } from '@/lib/csv'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  Download,
  ShieldCheck,
  PiggyBank,
  Coins,
  Plus,
  ChevronRight,
  Sparkles,
} from 'lucide-react'

export interface AccountBalanceItem {
  id: string
  name: string
  type: string
  bank_name: string | null
  purpose: string
  is_active: boolean
  initial_balance: number
  balance: number
}

export interface RingkasanTxItem {
  id: string
  type: 'income' | 'expense'
  amount: number
  occurred_at: string
  note: string | null
  kategori: string
  sumber: string
}

type PeriodKey = 'this_month' | 'last_month' | '3_months' | 'this_year' | 'all'

const PERIOD_LABELS: Record<PeriodKey, string> = {
  this_month: 'Bulan Ini',
  last_month: 'Bulan Lalu',
  '3_months': '3 Bulan Terakhir',
  this_year: 'Tahun Ini',
  all: 'Semua Waktu',
}

const PURPOSE_BADGE: Record<string, { label: string; cls: string }> = {
  general: {
    label: 'Harian',
    cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  emergency: {
    label: 'Dana Darurat',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  savings: {
    label: 'Tabungan',
    cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
  investment: {
    label: 'Investasi',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
}

function getPreviousYM(ym: string, monthsBack: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 - monthsBack, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function RingkasanClient({
  accounts,
  transactions,
}: {
  accounts: AccountBalanceItem[]
  transactions: RingkasanTxItem[]
}) {
  const [period, setPeriod] = useState<PeriodKey>('this_month')

  const currentYM = todayWIB().slice(0, 7) // YYYY-MM
  const currentYear = currentYM.slice(0, 4)
  const lastMonthYM = getPreviousYM(currentYM, 1)
  const min3MonthsYM = getPreviousYM(currentYM, 2)

  // Saldo per peruntukan
  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.is_active),
    [accounts]
  )
  const totalSaldo = useMemo(
    () => activeAccounts.reduce((s, a) => s + a.balance, 0),
    [activeAccounts]
  )
  const danaDarurat = useMemo(
    () =>
      activeAccounts
        .filter((a) => a.purpose === 'emergency')
        .reduce((s, a) => s + a.balance, 0),
    [activeAccounts]
  )
  const danaTabungan = useMemo(
    () =>
      activeAccounts
        .filter((a) => a.purpose === 'savings')
        .reduce((s, a) => s + a.balance, 0),
    [activeAccounts]
  )
  const danaInvestasi = useMemo(
    () =>
      activeAccounts
        .filter((a) => a.purpose === 'investment')
        .reduce((s, a) => s + a.balance, 0),
    [activeAccounts]
  )

  // Transaksi murni (bukan mutasi transfer internal)
  const pureTransactions = useMemo(
    () => transactions.filter((t) => !isTransferTx(t)),
    [transactions]
  )

  // Filter berdasarkan periode yang dipilih
  const periodTx = useMemo(() => {
    return pureTransactions.filter((t) => {
      const ym = toWIBYearMonth(t.occurred_at)
      if (period === 'this_month') return ym === currentYM
      if (period === 'last_month') return ym === lastMonthYM
      if (period === '3_months') return ym >= min3MonthsYM && ym <= currentYM
      if (period === 'this_year') return ym.startsWith(currentYear)
      return true
    })
  }, [pureTransactions, period, currentYM, lastMonthYM, min3MonthsYM, currentYear])

  const totalIncome = useMemo(
    () =>
      periodTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0),
    [periodTx]
  )
  const totalExpense = useMemo(
    () =>
      periodTx
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0),
    [periodTx]
  )
  const netCashflow = totalIncome - totalExpense
  const savingsRate =
    totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : 0

  // Hitung Health Score menggunakan bulan berjalan + 3 bulan sebelumnya
  const health = useMemo(() => {
    const pemasukanBulanIni = pureTransactions
      .filter((t) => t.type === 'income' && toWIBYearMonth(t.occurred_at) === currentYM)
      .reduce((s, t) => s + t.amount, 0)
    const pengeluaranBulanIni = pureTransactions
      .filter((t) => t.type === 'expense' && toWIBYearMonth(t.occurred_at) === currentYM)
      .reduce((s, t) => s + t.amount, 0)

    const prev3: number[] = [1, 2, 3].map((idx) => {
      const ym = getPreviousYM(currentYM, idx)
      return pureTransactions
        .filter((t) => t.type === 'income' && toWIBYearMonth(t.occurred_at) === ym)
        .reduce((s, t) => s + t.amount, 0)
    })

    return hitungHealthScore({
      pemasukanBulanIni,
      pengeluaranBulanIni,
      danaDarurat,
      danaTabungan,
      danaInvestasi,
      pemasukan3BulanTerakhir: prev3,
    })
  }, [pureTransactions, currentYM, danaDarurat, danaTabungan, danaInvestasi])

  // Rincian per kategori (Pemasukan & Pengeluaran pada periode terpilih)
  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>()
    periodTx
      .filter((t) => t.type === 'income')
      .forEach((t) => map.set(t.kategori, (map.get(t.kategori) || 0) + t.amount))
    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct: totalIncome > 0 ? Math.round((amount / totalIncome) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [periodTx, totalIncome])

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>()
    periodTx
      .filter((t) => t.type === 'expense')
      .forEach((t) => map.set(t.kategori, (map.get(t.kategori) || 0) + t.amount))
    return Array.from(map.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct: totalExpense > 0 ? Math.round((amount / totalExpense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [periodTx, totalExpense])

  const recent10 = transactions.slice(0, 10)

  const handleExportSummaryCSV = () => {
    downloadCSV(
      `ringkasan-keuangan-${period}-${todayWIB()}.csv`,
      ['Tanggal (WIB)', 'Tipe', 'Kategori', 'Sumber Dana', 'Nominal (Rp)', 'Catatan'],
      periodTx.map((t) => [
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
      {/* Header & Aksi Cepat */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Ringkasan Keuangan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Pantau posisi saldo, arus kas pemasukan & pengeluaran, serta progres dana prioritas kamu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pemasukan?tambah=1"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Pemasukan
          </Link>
          <Link
            href="/pengeluaran?tambah=1"
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-rose-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Pengeluaran
          </Link>
          <Link
            href="/transfer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Transfer
          </Link>
          <button
            onClick={handleExportSummaryCSV}
            disabled={periodTx.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <Download className="h-4 w-4" />
            Ekspor CSV
          </button>
        </div>
      </div>

      {/* Pemilih Periode & Banner Skor Kesehatan */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(PERIOD_LABELS) as PeriodKey[]).map((key) => (
            <button
              key={key}
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                period === key
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {PERIOD_LABELS[key]}
            </button>
          ))}
        </div>

        <Link
          href="/analisis"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-primary"
        >
          <Sparkles className="h-4 w-4 text-primary" />
          <span>Skor Kesehatan Keuangan:</span>
          <span className={`px-2 py-0.5 rounded-md font-semibold ${labelWarna(health.label)}`}>
            {health.skor}/100 · {health.label}
          </span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* 4 Kartu Utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MainStatCard
          title="Total Saldo Aktif"
          value={formatRupiah(totalSaldo)}
          subtitle={`${activeAccounts.length} sumber dana aktif`}
          tone="blue"
          icon={<Wallet className="h-5 w-5" />}
        />
        <MainStatCard
          title={`Pemasukan (${PERIOD_LABELS[period]})`}
          value={formatRupiah(totalIncome)}
          subtitle={`${periodTx.filter((t) => t.type === 'income').length} transaksi masuk`}
          tone="emerald"
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <MainStatCard
          title={`Pengeluaran (${PERIOD_LABELS[period]})`}
          value={formatRupiah(totalExpense)}
          subtitle={`${periodTx.filter((t) => t.type === 'expense').length} transaksi keluar`}
          tone="rose"
          icon={<TrendingDown className="h-5 w-5" />}
        />
        <MainStatCard
          title={`Arus Kas Bersih (${PERIOD_LABELS[period]})`}
          value={formatRupiah(netCashflow)}
          subtitle={
            totalIncome > 0
              ? `Rasio tabungan: ${savingsRate}% dari pemasukan`
              : 'Belum ada pemasukan pada periode ini'
          }
          tone={netCashflow >= 0 ? 'purple' : 'rose'}
          icon={<Coins className="h-5 w-5" />}
        />
      </div>

      {/* Progres Dana Prioritas: Darurat, Tabungan, Investasi */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <FundGoalCard
          title="Dana Darurat"
          amount={danaDarurat}
          target={health.danaDaruratTargetMin}
          idealTarget={health.danaDaruratTargetIdeal}
          tone="amber"
          icon={<ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
          helper={
            health.P > 0
              ? `Target min 3×P (${formatRupiah(Math.round(health.danaDaruratTargetMin))})`
              : 'Atur sumber dana berperuntukan Dana Darurat'
          }
        />
        <FundGoalCard
          title="Dana Tabungan"
          amount={danaTabungan}
          target={health.danaTabunganTarget}
          tone="blue"
          icon={<PiggyBank className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
          helper={
            health.P > 0
              ? `Target 24×P (${formatRupiah(Math.round(health.danaTabunganTarget))})`
              : 'Atur sumber dana berperuntukan Tabungan'
          }
        />
        <FundGoalCard
          title="Portofolio Investasi"
          amount={danaInvestasi}
          target={0}
          tone="emerald"
          icon={<TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
          helper={
            totalSaldo > 0
              ? `${Math.round((danaInvestasi / totalSaldo) * 100)}% dari total aset aktif`
              : 'Sumber dana berperuntukan Investasi'
          }
        />
      </div>

      {/* Ringkasan Rincian Kategori Pemasukan & Pengeluaran */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Rincian Pemasukan ({PERIOD_LABELS[period]})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribusi sumber pemasukan per kategori
              </p>
            </div>
            <Link
              href="/pemasukan"
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Buka Pemasukan →
            </Link>
          </div>
          {incomeByCategory.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
              Belum ada pemasukan pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {incomeByCategory.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.name}
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatRupiah(item.amount)}{' '}
                      <span className="text-xs text-slate-500 font-normal">
                        ({item.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.min(item.pct, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Rincian Pengeluaran ({PERIOD_LABELS[period]})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pos pengeluaran terbesar hingga terkecil
              </p>
            </div>
            <Link
              href="/pengeluaran"
              className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
            >
              Buka Pengeluaran →
            </Link>
          </div>
          {expenseByCategory.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
              Belum ada pengeluaran pada periode ini.
            </p>
          ) : (
            <div className="space-y-3">
              {expenseByCategory.map((item) => (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.name}
                    </span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      {formatRupiah(item.amount)}{' '}
                      <span className="text-xs text-slate-500 font-normal">
                        ({item.pct}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-rose-500 rounded-full"
                      style={{ width: `${Math.min(item.pct, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Saldo per Sumber Dana & 10 Transaksi Terakhir */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Saldo per Sumber Dana
            </h2>
            <Link
              href="/sumber-dana"
              className="text-xs font-medium text-primary hover:underline"
            >
              Kelola Sumber Dana →
            </Link>
          </div>
          <div className="space-y-2.5">
            {accounts.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
                Belum ada sumber dana. Tambahkan Dompet atau Rekening terlebih dahulu.
              </p>
            ) : (
              accounts.map((akun) => {
                const badge = PURPOSE_BADGE[akun.purpose] || PURPOSE_BADGE.general
                return (
                  <div
                    key={akun.id}
                    className={`flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 ${
                      akun.is_active ? '' : 'opacity-55'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {akun.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {akun.type === 'wallet'
                          ? 'Dompet Tunai / E-Wallet'
                          : `Rekening ${akun.bank_name ? `(${akun.bank_name})` : 'Bank'}`}{' '}
                        · {akun.is_active ? 'Aktif' : 'Nonaktif'}
                      </p>
                    </div>
                    <div
                      className={`text-sm font-bold whitespace-nowrap ${
                        akun.balance >= 0
                          ? 'text-slate-900 dark:text-white'
                          : 'text-destructive'
                      }`}
                    >
                      {formatRupiah(akun.balance)}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              10 Transaksi Terakhir
            </h2>
            <Link
              href="/transaksi"
              className="text-xs font-medium text-primary hover:underline"
            >
              Lihat Semua →
            </Link>
          </div>
          <div className="space-y-2.5">
            {recent10.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
                Belum ada transaksi tercatat.
              </p>
            ) : (
              recent10.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {t.note || t.kategori}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {t.kategori} · {t.sumber} · {formatTanggal(t.occurred_at)}
                    </div>
                  </div>
                  <div
                    className={`text-sm font-semibold whitespace-nowrap ${
                      t.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {t.type === 'income' ? '+' : '-'}
                    {formatRupiah(t.amount)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function MainStatCard({
  title,
  value,
  subtitle,
  tone,
  icon,
}: {
  title: string
  value: string
  subtitle: string
  tone: 'blue' | 'emerald' | 'rose' | 'purple'
  icon: React.ReactNode
}) {
  const map: Record<string, string> = {
    blue: 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-950/30 dark:text-blue-300 dark:border-blue-900/60',
    emerald:
      'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/60',
    rose: 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/60',
    purple:
      'bg-purple-50 border-purple-200 text-purple-800 dark:bg-purple-950/30 dark:text-purple-300 dark:border-purple-900/60',
  }

  return (
    <div className={`rounded-xl border p-4 ${map[tone]}`}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-85">
          {title}
        </p>
        {icon}
      </div>
      <p className="mt-2 text-xl font-bold">{value}</p>
      <p className="mt-1 text-xs opacity-80">{subtitle}</p>
    </div>
  )
}

function FundGoalCard({
  title,
  amount,
  target,
  idealTarget,
  tone,
  icon,
  helper,
}: {
  title: string
  amount: number
  target: number
  idealTarget?: number
  tone: 'amber' | 'blue' | 'emerald'
  icon: React.ReactNode
  helper: string
}) {
  const denom = idealTarget && idealTarget > 0 ? idealTarget : target
  const pct = denom > 0 ? Math.min(Math.round((amount / denom) * 100), 100) : amount > 0 ? 100 : 0
  const barColor =
    tone === 'amber'
      ? 'bg-amber-500'
      : tone === 'blue'
      ? 'bg-blue-500'
      : 'bg-emerald-500'

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {title}
        </span>
        {icon}
      </div>
      <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
        {formatRupiah(amount)}
      </p>
      <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="truncate pr-2">{helper}</span>
        {denom > 0 && <span className="font-semibold">{pct}%</span>}
      </div>
    </div>
  )
}
