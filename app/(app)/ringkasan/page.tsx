import { createClient } from '@/lib/supabase/server'
import { formatRupiah, formatTanggal } from '@/lib/format'
import Link from 'next/link'
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  ShieldCheck,
  PiggyBank,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'

interface SaldoSumberDana {
  id: string
  name: string
  type: string
  purpose: string
  is_active: boolean
  initial_balance: number
  balance: number
}

interface TransaksiTerakhir {
  id: string
  type: 'income' | 'expense'
  amount: number
  occurred_at: string
  note: string | null
  kategori: string
  sumber: string
}

interface RingkasanData {
  total_saldo: number
  dana_darurat: number
  dana_tabungan: number
  pemasukan_bulan_ini: number
  pengeluaran_bulan_ini: number
  saldo_sumber_dana: SaldoSumberDana[]
  transaksi_terakhir: TransaksiTerlastItem[]
}

interface TransaksiTerlastItem {
  id: string
  type: 'income' | 'expense'
  amount: number
  occurred_at: string
  note: string | null
  kategori: string
  sumber: string
}

export default async function RingkasanPage() {
  const supabase = createClient()

  const balancesData = await supabase.from('account_balances').select('*')
  const rows = (balancesData.data ?? []) as SaldoSumberDana[]

  const total_saldo = rows
    .filter((r) => r.is_active)
    .reduce((acc, r) => acc + Number(r.balance || 0), 0)
  const dana_darurat = rows
    .filter((r) => r.is_active && r.purpose === 'emergency')
    .reduce((acc, r) => acc + Number(r.balance || 0), 0)
  const dana_tabungan = rows
    .filter((r) => r.is_active && r.purpose === 'savings')
    .reduce((acc, r) => acc + Number(r.balance || 0), 0)

  const nowWIB = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })
  )
  const startOfMonthWIB = new Date(
    nowWIB.getFullYear(),
    nowWIB.getMonth(),
    1
  ).toISOString()

  const txAll = await supabase
    .from('transactions')
    .select('amount, type, occurred_at')
    .gte('occurred_at', startOfMonthWIB)

  const pemasukan_bulan_ini = (txAll.data ?? [])
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + Number(t.amount || 0), 0)
  const pengeluaran_bulan_ini = (txAll.data ?? [])
    .filter((t) => t.type === 'expense')
    .reduce((acc, t) => acc + Number(t.amount || 0), 0)

  const txLast = await supabase
    .from('transactions')
    .select(
      'id, type, amount, occurred_at, note, categories(name), accounts(name)'
    )
    .order('occurred_at', { ascending: false })
    .limit(10)

  const transaksi_terakhir = (txLast.data ?? []).map((t) => ({
    id: t.id,
    type: t.type,
    amount: Number(t.amount || 0),
    occurred_at: t.occurred_at,
    note: t.note,
    kategori: (t.categories as any)?.[0]?.name ?? null,
    sumber: (t.accounts as any)?.[0]?.name ?? null,
  })) as TransaksiTerakhir[]

  const saldo_sumber_dana = rows.map((r) => ({
    ...r,
    balance: Number(r.balance || 0),
    initial_balance: Number(r.initial_balance || 0),
  })) as SaldoSumberDana[]

  const data: RingkasanData = {
    total_saldo,
    dana_darurat,
    dana_tabungan,
    pemasukan_bulan_ini,
    pengeluaran_bulan_ini,
    saldo_sumber_dana,
    transaksi_terakhir,
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Ringkasan Keuangan
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Iklim kas anda, dana prioritas, dan ritme pemasukan pengeluaran.
          </p>
        </div>
        <Link
          href="/transaksi"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/25 transition-all hover:bg-[#1D4ED8] hover:shadow-xl"
        >
          Catat Transaksi
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Total Saldo — paling menonjol */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A] p-6 text-white shadow-[0_20px_45px_-18px_rgba(37,99,235,0.55)] dark:from-[#1E3A8A] dark:via-[#1D4ED8] dark:to-[#172554]">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#BFDBFE]">
              <Wallet className="h-4 w-4" />
              Total Saldo Aktif
            </p>
            <p className="text-4xl font-extrabold tracking-tight text-white lg:text-5xl">
              {formatRupiah(data.total_saldo)}
            </p>
            <p className="text-sm text-[#DBEAFE]/90">
              Gabungan dana dompet &amp; rekening aktif.
            </p>
          </div>
          <div className="hidden h-24 w-24 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm sm:flex">
            <Wallet className="h-12 w-12 text-white/90" />
          </div>
        </div>
      </div>

      {/* Kartu ringkasan utama */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <RingkasanCard
          icon={TrendingUp}
          label="Pemasukan Bulan Ini"
          value={formatRupiah(data.pemasukan_bulan_ini)}
          sub="Total pemasukan masuk"
          tone="emerald"
        />
        <RingkasanCard
          icon={TrendingDown}
          label="Pengeluaran Bulan Ini"
          value={formatRupiah(data.pengeluaran_bulan_ini)}
          sub="Total pengeluaran keluar"
          tone="rose"
        />
        <RingkasanCard
          icon={ArrowLeftRight}
          label="Arus Kas Bersih"
          value={formatRupiah(data.pemasukan_bulan_ini - data.pengeluaran_bulan_ini)}
          sub="Pemasukan dikurang pengeluaran"
          tone="blue"
        />
        <RingkasanCard
          icon={ShieldCheck}
          label="Dana Darurat"
          value={formatRupiah(data.dana_darurat)}
          sub="Saldo dana darurat aktif"
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Dana tabungan */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.25)] dark:border-slate-800 dark:bg-[#13234A]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1E3A8A]/40 dark:text-[#93C5FD]">
                <PiggyBank className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Dana Tabungan
                </p>
                <p className="text-lg font-extrabold text-slate-900 dark:text-slate-50">
                  {formatRupiah(data.dana_tabungan)}
                </p>
              </div>
            </div>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#1E3A8A]"
              style={{ width: `${Math.min((data.dana_tabungan / Math.max(1, data.total_saldo)) * 100, 100)}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Progres terhadap total saldo.
          </p>
        </div>

        {/* Saldo per sumber dana */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.25)] dark:border-slate-800 dark:bg-[#13234A]">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Saldo Per Sumber Dana
            </h2>
            <Link
              href="/sumber-dana"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Kelola
            </Link>
          </div>
          <div className="max-h-56 space-y-3 overflow-y-auto pr-1">
            {data.saldo_sumber_dana.length > 0 ? (
              data.saldo_sumber_dana.map((akun) => (
                <div
                  key={akun.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {akun.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {akun.type === 'wallet' ? 'Dompet' : 'Rekening'}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {formatRupiah(akun.balance)}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada sumber dana.
              </p>
            )}
          </div>
        </div>

        {/* 10 transaksi terakhir */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_30px_-20px_rgba(15,23,42,0.25)] dark:border-slate-800 dark:bg-[#13234A]">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              10 Transaksi Terakhir
            </h2>
            <Link
              href="/transaksi"
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Lihat Semua
            </Link>
          </div>
          <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {data.transaksi_terakhir.length > 0 ? (
              data.transaksi_terakhir.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {t.note || t.kategori}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t.sumber} · {formatTanggal(t.occurred_at)}
                    </p>
                  </div>
                  <p
                    className={`text-sm font-bold ${
                      t.type === 'income'
                        ? 'text-[#16A34A]'
                        : 'text-[#EF4444]'
                    }`}
                  >
                    {t.type === 'income' ? '+' : '-'}
                    {formatRupiah(t.amount)}
                  </p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Belum ada transaksi.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function RingkasanCard({
  icon: Icon,
  label,
  value,
  sub,
  tone,
}: {
  icon: LucideIcon
  label: string
  value: string
  sub: string
  tone: 'emerald' | 'rose' | 'blue' | 'amber'
}) {
  const tones: Record<string, { iconWrap: string; value: string }> = {
    emerald: { iconWrap: 'bg-[#ECFDF5] text-[#16A34A]', value: 'text-[#16A34A]' },
    rose: { iconWrap: 'bg-[#FEF2F2] text-[#EF4444]', value: 'text-[#EF4444]' },
    blue: { iconWrap: 'bg-[#EFF6FF] text-[#2563EB]', value: 'text-[#2563EB]' },
    amber: { iconWrap: 'bg-[#FFFBEB] text-[#B45309]', value: 'text-[#B45309]' },
  }

  const t = tones[tone]

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_30px_-22px_rgba(15,23,42,0.35)] transition-shadow hover:shadow-[0_18px_40px_-22px_rgba(15,23,42,0.45)] dark:border-slate-800 dark:bg-[#13234A]">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className={`text-2xl font-extrabold tracking-tight lg:text-3xl ${t.value}`}>
            {value}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{sub}</p>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.iconWrap}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )
}
