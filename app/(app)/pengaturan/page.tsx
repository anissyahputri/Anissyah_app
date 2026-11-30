'use client'

import { useState, useEffect, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Settings, User, Lock, Sun, Moon, CheckCircle2, AlertCircle } from 'lucide-react'

export default function PengaturanPage() {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')

  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPass, setSavingPass] = useState(false)

  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    if (typeof document !== 'undefined') {
      setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    }
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return
      setEmail(user.email || '')

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single()

      if (profile?.full_name) {
        setFullName(profile.full_name)
      }
    }
    init()
  }, [supabase])

  const applyTheme = (mode: 'light' | 'dark') => {
    setTheme(mode)
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', mode === 'dark')
      localStorage.setItem('keuangan_theme', mode)
    }
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileMsg(null)
    setSavingProfile(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setSavingProfile(false)
      setProfileMsg({ ok: false, text: 'Sesi berakhir, silakan masuk ulang.' })
      return
    }

    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      full_name: fullName.trim(),
    })

    setSavingProfile(false)
    if (error) {
      setProfileMsg({ ok: false, text: error.message })
    } else {
      setProfileMsg({ ok: true, text: 'Profil berhasil diperbarui.' })
    }
  }

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPassMsg(null)

    if (newPassword.length < 6) {
      setPassMsg({ ok: false, text: 'Kata sandi baru minimal 6 karakter.' })
      return
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ ok: false, text: 'Konfirmasi kata sandi tidak cocok.' })
      return
    }

    setSavingPass(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setSavingPass(false)

    if (error) {
      setPassMsg({ ok: false, text: error.message })
    } else {
      setNewPassword('')
      setConfirmPassword('')
      setPassMsg({ ok: true, text: 'Kata sandi berhasil diperbarui.' })
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
            <Settings className="h-5 w-5" />
          </span>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Pengaturan & Profil
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Kelola identitas profil, preferensi tampilan aplikasi, serta keamanan akun kamu.
        </p>
      </div>

      {/* Tema Tampilan */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
          Tema Tampilan
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Pilih mode terang atau gelap yang paling nyaman di mata kamu.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => applyTheme('light')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
              theme === 'light'
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sun className="h-4 w-4" />
            Mode Terang
          </button>
          <button
            type="button"
            onClick={() => applyTheme('dark')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium transition-colors ${
              theme === 'dark'
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Moon className="h-4 w-4" />
            Mode Gelap
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Profil Pengguna */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <User className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Profil Akun
            </h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            {profileMsg && (
              <div
                className={`flex items-center gap-2 rounded-lg p-3 text-xs font-medium ${
                  profileMsg.ok
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                }`}
              >
                {profileMsg.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {profileMsg.text}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Email Terdaftar
              </label>
              <input
                disabled
                value={email}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/60 px-3 text-sm text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Nama Lengkap
              </label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Nama kamu"
                className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </form>
        </div>

        {/* Keamanan / Kata Sandi */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Ubah Kata Sandi
            </h2>
          </div>

          <form onSubmit={handleSavePassword} className="space-y-4">
            {passMsg && (
              <div
                className={`flex items-center gap-2 rounded-lg p-3 text-xs font-medium ${
                  passMsg.ok
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                }`}
              >
                {passMsg.ok ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                {passMsg.text}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Kata Sandi Baru
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Konfirmasi Kata Sandi Baru
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingPass}
              className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-sm font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-60"
            >
              {savingPass ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
