import { Suspense } from 'react'
import TransactionManager from '@/components/TransactionManager'

export const metadata = {
  title: 'Pemasukan | Aplikasi Keuangan Personal',
}

export default function PemasukanPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-slate-500">
          Memuat halaman Pemasukan...
        </div>
      }
    >
      <TransactionManager mode="income" />
    </Suspense>
  )
}
