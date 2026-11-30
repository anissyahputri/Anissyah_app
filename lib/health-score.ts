import { formatRupiah } from './format'

/**
 * Financial Health Score sesuai PRD bagian 5.6.
 */

export interface HealthScoreInput {
  pemasukanBulanIni: number
  pengeluaranBulanIni: number
  danaDarurat: number
  danaTabungan: number
  danaInvestasi?: number
  pemasukan3BulanTerakhir: number[]
}

export interface HealthStage {
  id: 'emergency' | 'savings' | 'investment'
  label: string
  target: number
  terkunci: boolean
  keterangan?: string
  terkumpul: number
  progres: number // 0-1
  kekurangan: number
}

export interface HealthScoreResult {
  skor: number // 0-100
  label: string
  P: number
  danaDaruratTargetMin: number
  danaDaruratTargetIdeal: number
  danaTabunganTarget: number
  stages: HealthStage[]
  saran: string
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)

export function hitungHealthScore(input: HealthScoreInput): HealthScoreResult {
  const {
    pemasukanBulanIni,
    pengeluaranBulanIni,
    danaDarurat,
    danaTabungan,
    danaInvestasi = 0,
    pemasukan3BulanTerakhir,
  } = input

  // P: rata-rata pemasukan 3 bulan terakhir yang memiliki data (> 0); jika belum ada pakai bulan berjalan
  const bulanBerisi = pemasukan3BulanTerakhir.filter((n) => n > 0)
  const P =
    bulanBerisi.length > 0
      ? bulanBerisi.reduce((a, b) => a + b, 0) / bulanBerisi.length
      : pemasukanBulanIni

  const daruratMin = 3 * P
  const daruratIdeal = 6 * P
  const tabunganTarget = 24 * P

  // Skor dana darurat (aman saat P = 0)
  const skorDarurat =
    daruratIdeal > 0
      ? Math.min(danaDarurat / daruratIdeal, 1) * 50
      : danaDarurat > 0
      ? 50
      : 0

  // Skor tabungan (terkunci jika dana darurat < 3 x P atau P == 0)
  const daruratCukup = P > 0 && danaDarurat >= daruratMin
  const skorTabungan =
    daruratCukup && tabunganTarget > 0
      ? Math.min(danaTabungan / tabunganTarget, 1) * 30
      : 0

  // Skor arus kas
  const rasioSisa =
    pemasukanBulanIni > 0
      ? (pemasukanBulanIni - pengeluaranBulanIni) / pemasukanBulanIni
      : 0
  const skorArusKas = clamp(rasioSisa / 0.2, 0, 1) * 20

  const skor = Math.round(skorDarurat + skorTabungan + skorArusKas)
  const label = skorLabel(skor)

  const stages: HealthStage[] = [
    {
      id: 'emergency',
      label: 'Dana Darurat',
      target: daruratMin,
      terkunci: false,
      terkumpul: danaDarurat,
      progres: daruratIdeal > 0 ? Math.min(danaDarurat / daruratIdeal, 1) : 0,
      kekurangan: Math.max(daruratMin - danaDarurat, 0),
    },
    {
      id: 'savings',
      label: 'Tabungan',
      target: tabunganTarget,
      terkunci: !daruratCukup,
      keterangan: daruratCukup
        ? undefined
        : P <= 0
        ? 'Catat pemasukan terlebih dahulu untuk menghitung target'
        : `Dana darurat belum mencapai minimal 3 × P (${formatRupiah(Math.round(daruratMin))})`,
      terkumpul: danaTabungan,
      progres:
        daruratCukup && tabunganTarget > 0
          ? Math.min(danaTabungan / tabunganTarget, 1)
          : 0,
      kekurangan: daruratCukup
        ? Math.max(tabunganTarget - danaTabungan, 0)
        : tabunganTarget,
    },
    {
      id: 'investment',
      label: 'Investasi',
      target: Infinity,
      terkunci: !(daruratCukup && danaTabungan >= tabunganTarget),
      keterangan:
        !daruratCukup || danaTabungan < tabunganTarget
          ? 'Selesaikan target Dana Darurat dan Tabungan terlebih dahulu'
          : undefined,
      terkumpul: danaInvestasi,
      progres: daruratCukup && danaTabungan >= tabunganTarget ? 1 : 0,
      kekurangan: 0,
    },
  ]

  let saran = ''
  if (P <= 0) {
    saran =
      'Belum ada data pemasukan acuan. Tambahkan transaksi pemasukan untuk melihat rekomendasi target dana darurat dan tabungan.'
  } else if (!daruratCukup) {
    const kekuranganDarurat = Math.max(daruratMin - danaDarurat, 0)
    saran = `Dana darurat baru ${(danaDarurat / P).toFixed(1)} bulan pemasukan. Tambah ${formatRupiah(Math.round(kekuranganDarurat))} untuk mencapai minimal 3 bulan.`
  } else if (danaTabungan < tabunganTarget) {
    const kekuranganTabungan = Math.max(tabunganTarget - danaTabungan, 0)
    saran = `Dana darurat telah terpenuhi! Tabungan masih kurang ${formatRupiah(Math.round(kekuranganTabungan))} untuk mencapai target 24 × P.`
  } else {
    saran =
      'Keuangan kamu sangat sehat! Dana darurat & tabungan terpenuhi, kamu siap mengoptimalkan porsi investasi.'
  }

  return {
    skor,
    label,
    P,
    danaDaruratTargetMin: daruratMin,
    danaDaruratTargetIdeal: daruratIdeal,
    danaTabunganTarget: tabunganTarget,
    stages,
    saran,
  }
}

export function skorLabel(skor: number): string {
  if (skor < 40) return 'Perlu Perhatian'
  if (skor < 70) return 'Cukup Sehat'
  if (skor < 90) return 'Sehat'
  return 'Sangat Sehat'
}

export function labelWarna(label: string): string {
  switch (label) {
    case 'Perlu Perhatian':
      return 'text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40'
    case 'Cukup Sehat':
      return 'text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40'
    case 'Sehat':
      return 'text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40'
    default:
      return 'text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40'
  }
}
