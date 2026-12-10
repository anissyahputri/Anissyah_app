import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'

export const TZ = 'Asia/Jakarta'

// 9000000 -> "Rp 9.000.000,-"
export const formatRupiah = (n: number) => {
  const safe = Number.isFinite(n) ? Math.round(n) : 0
  const abs = Math.abs(safe)
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(abs)
  return safe < 0 ? `-Rp ${formatted},-` : `Rp ${formatted},-`
}

// ISO (UTC) -> "16/11/2026 14:30"
export const formatTanggal = (iso: string) =>
  formatInTimeZone(new Date(iso), TZ, 'dd/MM/yyyy HH:mm')

// ISO (UTC) -> "2026-11-16" (WIB, untuk <input type="date">)
export const toWIBDateInput = (iso: string) =>
  formatInTimeZone(new Date(iso), TZ, 'yyyy-MM-dd')

// ISO (UTC) -> "14:30" (WIB, untuk <input type="time">)
export const toWIBTimeInput = (iso: string) =>
  formatInTimeZone(new Date(iso), TZ, 'HH:mm')

// ISO (UTC) -> "2026-11" (WIB, untuk filter tahun-bulan)
export const toWIBYearMonth = (iso: string) =>
  formatInTimeZone(new Date(iso), TZ, 'yyyy-MM')

// Tanggal sekarang di WIB -> "YYYY-MM-DD"
export const todayWIB = () =>
  formatInTimeZone(new Date(), TZ, 'yyyy-MM-dd')

// Jam sekarang di WIB -> "HH:mm"
export const nowWIBTime = () =>
  formatInTimeZone(new Date(), TZ, 'HH:mm')

// Mendukung "YYYY-MM-DD" maupun "DD/MM/YYYY" + "HH:mm" -> ISO UTC
export function parseTanggal(tgl: string, jam: string): string {
  let y: string, m: string, d: string
  if (tgl.includes('/')) {
    const parts = tgl.split('/')
    d = parts[0].padStart(2, '0')
    m = parts[1].padStart(2, '0')
    y = parts[2]
  } else {
    const parts = tgl.split('-')
    y = parts[0]
    m = parts[1].padStart(2, '0')
    d = parts[2].padStart(2, '0')
  }
  const safeJam = jam && jam.includes(':') ? jam.slice(0, 5) : '00:00'
  return fromZonedTime(`${y}-${m}-${d}T${safeJam}:00`, TZ).toISOString()
}

// Input mask: "9000000" -> "9.000.000"
export const maskRupiah = (v: string) =>
  v.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')

export const unmaskRupiah = (v: string | number) => Number(String(v).replace(/\D/g, '')) || 0

// Deteksi apakah transaksi adalah bagian dari Transfer Antar Sumber Dana
export const isTransferTx = (tx: {
  note?: string | null
  categories?: { name?: string } | { name?: string }[] | null
  kategori?: string | null
}) => {
  const catName =
    tx.kategori ??
    (Array.isArray(tx.categories) ? tx.categories[0]?.name : tx.categories?.name) ??
    ''
  if (catName === 'Transfer Masuk' || catName === 'Transfer Keluar') return true
  if (tx.note && tx.note.startsWith('[TRANSFER')) return true
  return false
}
