'use client'

import { Suspense, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Mail, Lock, AlertCircle, ArrowRight, ShieldCheck, TrendingUp } from 'lucide-react'
import { Logo } from '@/components/Logo'

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTo = searchParams.get('redirectTo') ?? '/ringkasan'

  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error: err } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    setLoading(false)

    if (err) {
      setError('Email atau password salah')
      return
    }

    router.push(redirectTo)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F8FAFC] px-4 py-10 dark:bg-[#0B1526]">
      {/* Decorative gradient blobs */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#2563EB]/10 blur-3xl dark:bg-[#2563EB]/15" />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-[#1E3A8A]/10 blur-3xl dark:bg-[#1E3A8A]/20" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo showTagline />
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-50">
            Selamat Datang Kembali
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Kelola keuangan pribadi dan bangun masa depan yang lebih cerah.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.18)] dark:border-slate-800 dark:bg-[#13234A]">
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-600 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2.5 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/15 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900 dark:focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="password" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-10 pr-4 py-2.5 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/15 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-900 dark:focus:border-[#2563EB]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-[#2563EB]/30 transition-all hover:bg-[#1D4ED8] hover:shadow-xl hover:shadow-[#2563EB]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-70 active:scale-[0.99]"
            >
              {loading ? 'Memproses...' : 'Masuk ke ANISORA'}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </button>
          </form>

          <div className="mt-6 flex items-center gap-3 rounded-xl bg-[#EFF6FF] p-3.5 dark:bg-[#1E3A8A]/30">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB]/10 text-[#2563EB]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <p className="text-xs leading-relaxed text-[#172554] dark:text-slate-300">
              Akses aman dengan autentikasi berbasis akun pribadi Anda.
            </p>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum memiliki akses?{' '}
            <Link href="/login" className="font-semibold text-[#2563EB] hover:underline">
              Hubungi administrator ANISORA
            </Link>
          </p>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
          <TrendingUp className="h-3.5 w-3.5 text-[#16A34A]" />
          <span>Pemantauan arus kas &amp; kesehatan keuangan</span>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">Memuat...</div>}>
      <LoginForm />
    </Suspense>
  )
}
