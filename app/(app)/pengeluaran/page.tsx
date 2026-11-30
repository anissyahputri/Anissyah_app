import { Suspense } from 'react'
import TransactionManager from '@/components/TransactionManager'

export const metadata = {
  title: 'Pengeluaran | Aplikasi Keuangan Personal',
}

export default function PengeluaranPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Memuat halaman Pengeluaran...
        </div>
      }
    >
      <TransactionManager mode="expense" />
    </Suspense>
  )
}
