import { Suspense } from 'react'
import TransactionManager from '@/components/TransactionManager'

export const metadata = {
  title: 'Semua Transaksi | Aplikasi Keuangan Personal',
}

export default function TransaksiPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Memuat riwayat transaksi...
        </div>
      }
    >
      <TransactionManager mode="all" />
    </Suspense>
  )
}
