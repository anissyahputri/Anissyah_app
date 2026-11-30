'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  LayoutDashboard,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  PieChart,
  Target,
  BarChart3,
  Wallet,
  Tags,
  FileSpreadsheet,
  Receipt,
  Settings,
  LogOut,
  Menu,
  ChevronLeft,
  Sun,
  Moon,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'

interface NavGroup {
  group: string
  items: {
    href: string
    label: string
    icon: LucideIcon
    badge?: string
  }[]
}

const navGroups: NavGroup[] = [
  {
    group: 'Menu Utama',
    items: [
      { href: '/ringkasan', label: 'Ringkasan Keuangan', icon: LayoutDashboard },
      { href: '/pemasukan', label: 'Pemasukan', icon: TrendingUp },
      { href: '/pengeluaran', label: 'Pengeluaran', icon: TrendingDown },
      { href: '/transfer', label: 'Transfer Dana', icon: ArrowLeftRight },
    ],
  },
  {
    group: 'Perencanaan & Analisis',
    items: [
      { href: '/anggaran', label: 'Anggaran Bulanan', icon: PieChart },
      { href: '/target-keuangan', label: 'Target Keuangan', icon: Target },
      { href: '/analisis', label: 'Analisis & Grafik', icon: BarChart3 },
    ],
  },
  {
    group: 'Kelola & Laporan',
    items: [
      { href: '/sumber-dana', label: 'Sumber Dana', icon: Wallet },
      { href: '/kategori', label: 'Kategori', icon: Tags },
      { href: '/laporan', label: 'Laporan & Ekspor', icon: FileSpreadsheet },
      { href: '/transaksi', label: 'Semua Transaksi', icon: Receipt },
      { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
]

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)
  const [isDark, setIsDark] = useState(false)
  const [user, setUser] = useState<{ email?: string } | null>(null)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('keuangan_theme')
      const prefersDark = savedTheme === 'dark'
      document.documentElement.classList.toggle('dark', prefersDark)
      setIsDark(prefersDark)
    }

    const supabase = createClient()

    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setUser(user ?? null)
      setSessionReady(true)
    }

    init()

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setUser(session?.user ?? null)
        if (event === 'SIGNED_OUT') {
          router.push('/login')
        }
      }
    )

    return () => {
      authListener?.subscription.unsubscribe()
    }
  }, [router])

  // Tutup drawer mobile saat pindah halaman
  useEffect(() => {
    setMobileOpen(false)
  }, [pathname])

  const toggleTheme = () => {
    const next = !isDark
    setIsDark(next)
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next)
      localStorage.setItem('keuangan_theme', next ? 'dark' : 'light')
    }
  }

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  if (!sessionReady) {
    return null
  }

  const activeLabel =
    navGroups
      .flatMap((g) => g.items)
      .find((i) => pathname === i.href || pathname.startsWith(i.href + '/'))
      ?.label || 'Aplikasi Keuangan'

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Sidebar Desktop & Mobile */}
      <aside
        className={`print:hidden fixed inset-y-0 left-0 z-30 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-transform duration-300 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${sidebarOpen ? 'lg:translate-x-0' : 'lg:-translate-x-full'}`}
      >
        <div className="flex h-full flex-col">
          {/* Brand Header */}
          <div className="flex h-14 items-center justify-between px-4 border-b border-slate-200 dark:border-slate-800">
            <Link href="/ringkasan" className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center font-bold text-white shadow-sm">
                K
              </div>
              <div className="leading-tight">
                <span className="block font-bold text-sm text-slate-900 dark:text-white">
                  KeuanganKu
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  Personal Finance
                </span>
              </div>
            </Link>

            <button
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Tutup menu"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>

          {/* Daftar Menu Terkelompok */}
          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {navGroups.map((section) => (
              <div key={section.group}>
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {section.group}
                </p>
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const Icon = item.icon
                    const isActive =
                      pathname === item.href ||
                      pathname.startsWith(item.href + '/')
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-primary text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Footer Akun & Keluar */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
            {user?.email && (
              <div className="px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 truncate">
                {user.email}
              </div>
            )}
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay Mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Konten Utama */}
      <div
        className={`flex-1 flex flex-col min-w-0 overflow-hidden transition-all duration-300 print:pl-0 ${
          sidebarOpen ? 'lg:pl-64' : 'lg:pl-0'
        }`}
      >
        <header className="print:hidden sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur">
          <div className="flex items-center gap-3">
            {/* Tombol Buka Menu Mobile */}
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Tombol Toggle Sidebar Desktop */}
            <button
              onClick={() => setSidebarOpen((v) => !v)}
              className="hidden lg:flex p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              aria-label="Sembunyikan atau tampilkan sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {activeLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  )
}
