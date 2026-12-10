'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  hitungHealthScore,
  skorLabel,
  labelWarna,
  type HealthScoreResult,
} from '@/lib/health-score'
import { formatRupiah } from '@/lib/format'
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
  Activity,
  ShieldAlert,
  Coins,
} from 'lucide-react'

const COLORS = ['#2563EB', '#16A34A', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899']

const MONTHS_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des',
]

export default function AnalisisPage() {
  const [data, setData] = useState<{
    pemasukanBulanIni: number
    pengeluaranBulanIni: number
    danaDarurat: number
    danaTabungan: number
    pemasukan3Bulan: number[]
    cashflow: { month: number; income: number; expense: number }[]
    expenseDist: { category: string; total: number; percentage: number }[]
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [health, setHealth] = useState<HealthScoreResult | null>(null)

  const supabase = createClient()

  useEffect(() => {
    const load = async () => {
      const now = new Date()
      const nowWIB = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }))
      const year = nowWIB.getFullYear()
      const startOfMonth = new Date(nowWIB.getFullYear(), nowWIB.getMonth(), 1).toISOString()

      const { data: balances } = await supabase.from('account_balances').select('*')
      const rows = (balances ?? []) as Array<{
        purpose: string
        is_active: boolean
        balance: number
      }>
      const danaDarurat = rows
        .filter((r) => r.is_active && r.purpose === 'emergency')
        .reduce((acc, r) => acc + Number(r.balance || 0), 0)
      const danaTabungan = rows
        .filter((r) => r.is_active && r.purpose === 'savings')
        .reduce((acc, r) => acc + Number(r.balance || 0), 0)

      const { data: txMonth } = await supabase
        .from('transactions')
        .select('amount, type, occurred_at')
        .gte('occurred_at', startOfMonth)
      const pemasukanBulanIni = (txMonth ?? [])
        .filter((t) => t.type === 'income')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0)
      const pengeluaranBulanIni = (txMonth ?? [])
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => acc + Number(t.amount || 0), 0)

      const pemasukan3Bulan: number[] = []
      for (let i = 1; i <= 3; i++) {
        const d = new Date(nowWIB.getFullYear(), nowWIB.getMonth() - i, 1)
        const start = new Date(d.getFullYear(), d.getMonth(), 1).toISOString()
        const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).toISOString()
        const { data: tx } = await supabase
          .from('transactions')
          .select('amount, type, occurred_at')
          .gte('occurred_at', start)
          .lt('occurred_at', end)
        const total = (tx ?? [])
          .filter((t) => t.type === 'income')
          .reduce((acc, t) => acc + Number(t.amount || 0), 0)
        pemasukan3Bulan.push(total)
      }

      let cashflow: { month: number; income: number; expense: number }[] = []
      try {
        const { data: cf } = await supabase.rpc('monthly_cashflow', { p_year: year })
        cashflow = (cf ?? []).map((r: any) => ({
          month: Number(r.month),
          income: Number(r.income || 0),
          expense: Number(r.expense || 0),
        }))
      } catch {
        /* ignore */
      }

      let expenseDist: { category: string; total: number; percentage: number }[] = []
      try {
        const endOfMonth = new Date(nowWIB.getFullYear(), nowWIB.getMonth() + 1, 1).toISOString()
        const { data: dist } = await supabase.rpc('expense_distribution', {
          p_start: startOfMonth,
          p_end: endOfMonth,
        })
        expenseDist = (dist ?? []).map((r: any) => ({
          category: r.category,
          total: Number(r.total || 0),
          percentage: Number(r.percentage || 0),
        }))
      } catch {
        /* ignore */
      }

      setData({
        pemasukanBulanIni,
        pengeluaranBulanIni,
        danaDarurat,
        danaTabungan,
        pemasukan3Bulan,
        cashflow,
        expenseDist,
      })

      setHealth(
        hitungHealthScore({
          pemasukanBulanIni,
          pengeluaranBulanIni,
          danaDarurat,
          danaTabungan,
          pemasukan3BulanTerakhir: pemasukan3Bulan,
        })
      )

      setLoading(false)
    }

    load()
  }, [supabase])

  if (loading) {
    return (
      <div className="flex h-[420px] items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Activity className="h-8 w-8 animate-spin text-[#2563EB]" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Memuat analisis...</p>
        </div>
      </div>
    )
  }

  if (!data || !health) return null

  const { pemasukanBulanIni, pengeluaranBulanIni, danaDarurat, danaTabungan, cashflow, expenseDist } = data
  const chartData: { month: number; income: number; expense: number }[] =
    cashflow.length > 0 ? cashflow : Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, expense: 0 }))

  const totalExpense = expenseDist.reduce((acc, d) => acc + d.total, 0)
  const topExpense = expenseDist[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
          Analisis &amp; Grafik
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Skor kesehatan keuangan, arus kas tahunan, dan distribusi pengeluaran.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_14px_40px_-24px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#13234A]">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">Financial Health Score</h2>
              <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${labelWarna(health.label)}`}>
                {skorLabel(health.skor)}
              </span>
            </div>
            <div className="flex items-end gap-2">
              <span className="text-6xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
                {health.skor}
              </span>
              <span className="pb-2 text-sm font-medium text-slate-500 dark:text-slate-400">/ 100</span>
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{health.saran}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pemasukan bulanan acuan: {formatRupiah(Math.round(health.P))}
            </p>
          </div>

          <div className="relative h-40 w-40 shrink-0">
            <svg className="h-full w-full" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="40" stroke="hsl(214, 3%, 91%)" strokeWidth="9" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="40"
                stroke={health.skor < 70 ? (health.skor < 40 ? '#EF4444' : '#F59E0B') : '#2563EB'}
                strokeWidth="9"
                fill="none"
                strokeDasharray={`${(health.skor / 100) * 251.3} 251.3`}
                strokeLinecap="round"
                className="transition-all duration-1000"
                style={{ transform: 'rotate(-90deg)', transformOrigin: 'center' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-slate-900 dark:text-slate-50">{health.skor}</span>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">skor</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          {health.stages.map((stage) => (
            <div
              key={stage.id}
              className={`rounded-2xl border p-4 ${
                stage.terkunci
                  ? 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] dark:border-[#1E3A8A]/40 dark:bg-[#1E3A8A]/20'
              }`}
            >
              <div className="flex items-center gap-2">
                {stage.terkunci ? (
                  <ShieldAlert className="h-5 w-5 text-slate-400" />
                ) : (
                  <Coins className="h-5 w-5 text-[#2563EB]" />
                )}
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">{stage.label}</span>
              </div>
              {stage.terkunci ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Terkunci: {stage.keterangan}</p>
              ) : (
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Terkumpul</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-50">{formatRupiah(Math.round(stage.terkumpul))}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Target</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-50">
                      {stage.target === Infinity ? '-' : formatRupiah(Math.round(stage.target))}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${Math.min(stage.progres * 100, 100)}%` }} />
                  </div>
                  {stage.kekurangan > 0 && (
                    <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD]">
                      Kekurangan: {formatRupiah(Math.round(stage.kekurangan))}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_14px_40px_-24px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#13234A]">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">Arus Kas Tahunan</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', year: 'numeric' })}
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(214, 3%, 91%)" />
                <XAxis dataKey="month" tickFormatter={(val: number) => MONTHS_ID[Number(val) - 1] || ''} />
                <YAxis />
                <Tooltip
                  content={({ active, payload }: any) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload
                      return (
                        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                          <p className="text-xs font-semibold text-slate-500">{MONTHS_ID[d.month - 1]}</p>
                          <p className="text-sm font-semibold text-[#16A34A]">Pemasukan: {formatRupiah(d.income)}</p>
                          <p className="text-sm font-semibold text-[#EF4444]">Pengeluaran: {formatRupiah(d.expense)}</p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">Bersih: {formatRupiah(d.income - d.expense)}</p>
                        </div>
                      )
                    }
                    return null
                  }}
                />
                <Bar dataKey="income" fill="#16A34A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" fill="#EF4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_14px_40px_-24px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#13234A]">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">Distribusi Pengeluaran</h2>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={expenseDist.length > 0 ? expenseDist : [{ category: 'Tidak Ada Data', total: 1, percentage: 0 }]}
                  dataKey="total"
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  fill="#2563EB"
                >
                  {(expenseDist.length > 0 ? expenseDist : [{ category: 'Tidak Ada Data', total: 1, percentage: 0 }]).map(
                    (entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    )
                  )}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          {topExpense && topExpense.total > 0 && (
            <p className="mt-3 text-xs font-medium text-slate-700 dark:text-slate-300">
              Pengeluaran terbesar:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {topExpense.category} ({topExpense.percentage}%, {formatRupiah(topExpense.total)})
              </span>
            </p>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<TrendingUp className="h-5 w-5 text-[#16A34A]" />}
          label="Pemasukan Bulan Ini"
          value={formatRupiah(pemasukanBulanIni)}
          tone="emerald"
        />
        <StatCard
          icon={<Wallet className="h-5 w-5 text-[#EF4444]" />}
          label="Pengeluaran Bulan Ini"
          value={formatRupiah(pengeluaranBulanIni)}
          tone="rose"
        />
        <StatCard
          icon={<PiggyBank className="h-5 w-5 text-[#2563EB]" />}
          label="Dana Darurat"
          value={formatRupiah(danaDarurat)}
          tone="blue"
        />
        <StatCard
          icon={<PiggyBank className="h-5 w-5 text-[#8B5CF6]" />}
          label="Dana Tabungan"
          value={formatRupiah(danaTabungan)}
          tone="purple"
        />
      </div>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode
  label: string
  value: string
  tone: 'emerald' | 'rose' | 'blue' | 'purple'
}) {
  const tones: Record<string, { wrap: string; value: string }> = {
    emerald: { wrap: 'bg-[#ECFDF5] text-[#16A34A]', value: 'text-[#16A34A]' },
    rose: { wrap: 'bg-[#FEF2F2] text-[#EF4444]', value: 'text-[#EF4444]' },
    blue: { wrap: 'bg-[#EFF6FF] text-[#2563EB]', value: 'text-[#2563EB]' },
    purple: { wrap: 'bg-[#F5F3FF] text-[#8B5CF6]', value: 'text-[#8B5CF6]' },
  }
  const t = tones[tone]

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_30px_-22px_rgba(15,23,42,0.35)] dark:border-slate-800 dark:bg-[#13234A]">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</p>
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${t.wrap}`}>{icon}</div>
      </div>
      <p className={`mt-3 text-xl font-extrabold tracking-tight lg:text-2xl ${t.value}`}>{value}</p>
    </div>
  )
}
