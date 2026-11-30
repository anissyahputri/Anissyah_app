'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  hitungHealthScore,
  skorLabel,
  labelWarna,
} from '@/lib/health-score'
import {
  formatRupiah,
  todayWIB,
  toWIBYearMonth,
  isTransferTx,
} from '@/lib/format'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import {
  TrendingUp,
  Wallet,
  PiggyBank,
  Coins,
  Activity,
  ShieldAlert,
} from 'lucide-react'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6']

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des',
]

type PiePeriod = 'month' | '3months' | 'year'

function prevYM(ym: string, back: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 - back, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export default function AnalisisPage() {
  const currentYM = todayWIB().slice(0, 7)
  const [selectedYear, setSelectedYear] = useState<string>(currentYM.slice(0, 4))
  const [piePeriod, setPiePeriod] = useState<PiePeriod>('month')

  const [accounts, setAccounts] = useState<any[]>([])
  const [transactions, setTransactions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      const [balRes, txRes] = await Promise.all([
        supabase.from('account_balances').select('*'),
        supabase
          .from('transactions')
          .select('type, amount, occurred_at, note, categories(name)'),
      ])
      setAccounts(balRes.data ?? [])
      setTransactions(txRes.data ?? [])
      setLoading(false)
    }
    load()
  }, [supabase])

  const pureTx = useMemo(
    () =>
      transactions
        .filter((t) => !isTransferTx(t))
        .map((t) => ({
          type: t.type as 'income' | 'expense',
          amount: Number(t.amount || 0),
          ym: toWIBYearMonth(t.occurred_at),
          kategori: Array.isArray(t.categories)
            ? t.categories[0]?.name || 'Lain-lain'
            : t.categories?.name || 'Lain-lain',
        })),
    [transactions]
  )

  const years = useMemo(() => {
    const set = new Set<string>([currentYM.slice(0, 4)])
    pureTx.forEach((t) => set.add(t.ym.slice(0, 4)))
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [pureTx, currentYM])

  const danaDarurat = useMemo(
    () =>
      accounts
        .filter((r) => r.is_active && r.purpose === 'emergency')
        .reduce((s, r) => s + Number(r.balance || 0), 0),
    [accounts]
  )
  const danaTabungan = useMemo(
    () =>
      accounts
        .filter((r) => r.is_active && r.purpose === 'savings')
        .reduce((s, r) => s + Number(r.balance || 0), 0),
    [accounts]
  )
  const danaInvestasi = useMemo(
    () =>
      accounts
        .filter((r) => r.is_active && r.purpose === 'investment')
        .reduce((s, r) => s + Number(r.balance || 0), 0),
    [accounts]
  )

  const pemasukanBulanIni = useMemo(
    () =>
      pureTx
        .filter((t) => t.type === 'income' && t.ym === currentYM)
        .reduce((s, t) => s + t.amount, 0),
    [pureTx, currentYM]
  )
  const pengeluaranBulanIni = useMemo(
    () =>
      pureTx
        .filter((t) => t.type === 'expense' && t.ym === currentYM)
        .reduce((s, t) => s + t.amount, 0),
    [pureTx, currentYM]
  )

  const health = useMemo(() => {
    const prev3 = [1, 2, 3].map((idx) => {
      const ym = prevYM(currentYM, idx)
      return pureTx
        .filter((t) => t.type === 'income' && t.ym === ym)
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
  }, [
    pureTx,
    currentYM,
    pemasukanBulanIni,
    pengeluaranBulanIni,
    danaDarurat,
    danaTabungan,
    danaInvestasi,
  ])

  const cashflowData = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const mStr = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`
      const rows = pureTx.filter((t) => t.ym === mStr)
      return {
        month: idx + 1,
        income: rows
          .filter((t) => t.type === 'income')
          .reduce((s, t) => s + t.amount, 0),
        expense: rows
          .filter((t) => t.type === 'expense')
          .reduce((s, t) => s + t.amount, 0),
      }
    })
  }, [pureTx, selectedYear])

  const expenseDist = useMemo(() => {
    const min3 = prevYM(currentYM, 2)
    const rows = pureTx.filter((t) => {
      if (t.type !== 'expense') return false
      if (piePeriod === 'month') return t.ym === currentYM
      if (piePeriod === '3months') return t.ym >= min3 && t.ym <= currentYM
      return t.ym.startsWith(selectedYear)
    })
    const total = rows.reduce((s, r) => s + r.amount, 0)
    const map = new Map<string, number>()
    rows.forEach((r) => map.set(r.kategori, (map.get(r.kategori) || 0) + r.amount))
    return Array.from(map.entries())
      .map(([category, sum]) => ({
        category,
        total: sum,
        percentage: total > 0 ? Math.round((sum / total) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.total - a.total)
  }, [pureTx, piePeriod, currentYM, selectedYear])

  if (loading) {
    return (
      <div className="flex h-[360px] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Activity className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Memuat analisis keuangan...
          </p>
        </div>
      </div>
    )
  }

  const circumference = 2 * Math.PI * 40

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Analisis & Grafik Keuangan
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Skor kesehatan keuangan, arus kas tahunan, dan distribusi pengeluaran per kategori.
        </p>
      </div>

      {/* Financial Health Score */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-5">
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Financial Health Score
            </h2>
            <span
              className={`px-2.5 py-1 rounded-md text-xs font-semibold ${labelWarna(
                health.label
              )}`}
            >
              {skorLabel(health.skor)}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            P (Pemasukan bulanan acuan):{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {formatRupiah(Math.round(health.P))}
            </strong>
          </p>
          <p className="mt-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            {health.saran}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          {/* Gauge */}
          <div className="flex flex-col items-center justify-center p-2">
            <div className="relative h-32 w-32">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                  strokeWidth="9"
                  fill="none"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  stroke={
                    health.skor < 40
                      ? '#ef4444'
                      : health.skor < 70
                      ? '#f59e0b'
                      : '#10b981'
                  }
                  strokeWidth="9"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={
                    circumference - (health.skor / 100) * circumference
                  }
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-slate-900 dark:text-white">
                  {health.skor}
                </span>
                <span className="text-xs text-slate-500">/ 100</span>
              </div>
            </div>
          </div>

          {/* 3 Kartu Tahapan */}
          {health.stages.map((stage) => (
            <div
              key={stage.id}
              className={`rounded-lg border p-4 h-full ${
                stage.terkunci
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900'
                  : 'border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-800/60'
              }`}
            >
              <div className="flex items-center gap-2 mb-2">
                {stage.terkunci ? (
                  <ShieldAlert className="h-4 w-4 text-slate-400" />
                ) : (
                  <Coins className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {stage.label}
                </span>
              </div>
              {stage.terkunci ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Terkunci: {stage.keterangan}
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Terkumpul</span>
                    <span className="font-semibold">
                      {formatRupiah(Math.round(stage.terkumpul))}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>Target</span>
                    <span>
                      {stage.target === Infinity
                        ? 'Siap Berinvestasi'
                        : formatRupiah(Math.round(stage.target))}
                    </span>
                  </div>
                  <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${Math.min(stage.progres * 100, 100)}%` }}
                    />
                  </div>
                  {stage.kekurangan > 0 && (
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      Kurang: {formatRupiah(Math.round(stage.kekurangan))}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Grafik Arus Kas & Pie Pengeluaran */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Arus Kas 12 Bulan
              </h2>
              <p className="text-xs text-slate-500">
                Pemasukan (hijau) vs Pengeluaran (merah)
              </p>
            </div>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-900 dark:text-white"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cashflowData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                <XAxis
                  dataKey="month"
                  tickFormatter={(val: number) => MONTHS_ID[val - 1]}
                  fontSize={12}
                />
                <YAxis
                  tickFormatter={(val: number) =>
                    val >= 1_000_000
                      ? `${(val / 1_000_000).toFixed(0)}jt`
                      : val >= 1_000
                      ? `${(val / 1_000).toFixed(0)}rb`
                      : String(val)
                  }
                  fontSize={11}
                  width={45}
                />
                <Tooltip
                  content={({ active, payload }: any) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload
                      return (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 rounded-lg shadow-lg text-xs space-y-1">
                          <p className="font-bold text-slate-700 dark:text-slate-300">
                            {MONTHS_ID[d.month - 1]} {selectedYear}
                          </p>
                          <p className="text-emerald-600 font-semibold">
                            Pemasukan: {formatRupiah(d.income)}
                          </p>
                          <p className="text-rose-600 font-semibold">
                            Pengeluaran: {formatRupiah(d.expense)}
                          </p>
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Bersih: {formatRupiah(d.income - d.expense)}
                          </p>
                        </div>
                      )
                    }
                    return null
                  }}
                />
                <Bar dataKey="income" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expense" fill="#ef4444" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Distribusi Pengeluaran
              </h2>
              <p className="text-xs text-slate-500">Proporsi pengeluaran per kategori</p>
            </div>
            <select
              value={piePeriod}
              onChange={(e) => setPiePeriod(e.target.value as PiePeriod)}
              className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="month">Bulan Ini</option>
              <option value="3months">3 Bulan Terakhir</option>
              <option value="year">Tahun {selectedYear}</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 items-center">
            <div className="w-full sm:w-1/2 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      expenseDist.length > 0
                        ? expenseDist
                        : [{ category: 'Kosong', total: 1, percentage: 0 }]
                    }
                    dataKey="total"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                  >
                    {(expenseDist.length > 0
                      ? expenseDist
                      : [{ category: 'Kosong', total: 1 }]
                    ).map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          expenseDist.length > 0
                            ? COLORS[index % COLORS.length]
                            : '#cbd5e1'
                        }
                      />
                    ))}
                  </Pie>
                  {expenseDist.length > 0 && (
                    <Tooltip
                      formatter={(val: any) => formatRupiah(Number(val || 0))}
                    />
                  )}
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="w-full sm:w-1/2 space-y-2 max-h-56 overflow-y-auto">
              {expenseDist.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Belum ada data pengeluaran pada periode ini.
                </p>
              ) : (
                expenseDist.map((d, i) => (
                  <div key={d.category} className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: COLORS[i % COLORS.length] }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {d.category}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatRupiah(d.total)} ({d.percentage}%)
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {expenseDist.length > 0 && expenseDist[0].total > 0 && (
            <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
              Pengeluaran terbesar:{' '}
              <strong className="text-slate-900 dark:text-white">
                {expenseDist[0].category} ({expenseDist[0].percentage}%,{' '}
                {formatRupiah(expenseDist[0].total)})
              </strong>
            </p>
          )}
        </section>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          judul="Pemasukan Bulan Ini"
          nilai={formatRupiah(pemasukanBulanIni)}
          icon={<TrendingUp className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
        />
        <StatCard
          judul="Pengeluaran Bulan Ini"
          nilai={formatRupiah(pengeluaranBulanIni)}
          icon={<Wallet className="h-5 w-5 text-rose-600 dark:text-rose-400" />}
        />
        <StatCard
          judul="Dana Darurat"
          nilai={formatRupiah(danaDarurat)}
          icon={<PiggyBank className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
        />
        <StatCard
          judul="Dana Tabungan"
          nilai={formatRupiah(danaTabungan)}
          icon={<Coins className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
        />
      </div>
    </div>
  )
}

function StatCard({
  judul,
  nilai,
  icon,
}: {
  judul: string
  nilai: string
  icon: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">
          {judul}
        </p>
        <div className="p-1.5 rounded bg-slate-100 dark:bg-slate-800">{icon}</div>
      </div>
      <p className="text-lg font-bold text-slate-900 dark:text-white">{nilai}</p>
    </div>
  )
}
