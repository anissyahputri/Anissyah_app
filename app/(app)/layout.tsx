'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Target,
  PieChart,
  Database,
  Tags,
  FileBarChart,
  Settings,
  LogOut,
  Menu,
  TrendingUp,
  TrendingDown,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { Logo } from '@/components/Logo'

interface NavItem {
  href: string
  label: string
  icon: LucideIcon
}

interface NavSection {
  title: string
  items: NavItem[]
}

const navSections: NavSection[] = [
  {
    title: 'MENU UTAMA',
    items: [
      { href: '/ringkasan', label: 'Ringkasan Keuangan', icon: LayoutDashboard },
      { href: '/transaksi', label: 'Riwayat Transaksi', icon: Wallet },
      { href: '/pemasukan', label: 'Pemasukan', icon: TrendingUp },
      { href: '/pengeluaran', label: 'Pengeluaran', icon: TrendingDown },
      { href: '/transfer', label: 'Transfer Dana', icon: ArrowLeftRight },
    ],
  },
  {
    title: 'PERENCANAAN & ANALISIS',
    items: [
      { href: '/anggaran', label: 'Anggaran Bulanan', icon: Target },
      { href: '/target-keuangan', label: 'Target Keuangan', icon: Target },
      { href: '/analisis', label: 'Analisis & Grafik', icon: PieChart },
    ],
  },
  {
    title: 'KELOLA & LAPORAN',
    items: [
      { href: '/sumber-dana', label: 'Sumber Dana', icon: Database },
      { href: '/kategori', label: 'Kategori', icon: Tags },
      { href: '/laporan', label: 'Laporan & Ekspor', icon: FileBarChart },
      { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
    ],
  },
]

const pageTitles: Record<string, string> = {
  '/ringkasan': 'Ringkasan Keuangan',
  '/transaksi': 'Riwayat Transaksi',
  '/pemasukan': 'Pemasukan',
  '/pengeluaran': 'Pengeluaran',
  '/transfer': 'Transfer Dana',
  '/anggaran': 'Anggaran Bulanan',
  '/target-keuangan': 'Target Keuangan',
  '/analisis': 'Analisis & Grafik',
  '/sumber-dana': 'Sumber Dana',
  '/kategori': 'Kategori',
  '/laporan': 'Laporan & Ekspor',
  '/pengaturan': 'Pengaturan',
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [user, setUser] = useState<{ email?: string } | null>(null)
  const [isDark, setIsDark] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const savedTheme = localStorage.getItem('anisora-theme')
    const prefersDark = document.documentElement.classList.contains('dark')
    if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
      document.documentElement.classList.add('dark')
      setIsDark(true)
    }

    const supabase = createClient()
    const init = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        setUser(user ?? null)
      } catch (err) {
        console.error('Gagal memuat sesi pengguna:', err)
      }
    }

    init()

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (event === 'SIGNED_OUT') {
        router.push('/login')
      }
    })

    return () => {
      authListener?.subscription.unsubscribe()
    }
  }, [router])

  const toggleDarkMode = () => {
    const nextDark = !isDark
    setIsDark(nextDark)
    if (nextDark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('anisora-theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('anisora-theme', 'light')
    }
  }

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  const isActive = (href: string) => {
    if (href === '/transaksi') {
      return pathname === '/transaksi' || pathname.startsWith('/transaksi/')
    }
    return pathname === href
  }

  const currentTitle =
    Object.entries(pageTitles).find(([key]) => pathname === key || pathname.startsWith(`${key}/`))?.[1] ??
    'ANISORA'

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#172554] via-[#1E3A8A] to-[#1D4ED8] text-white shadow-xl">
      <div className="flex h-20 items-center border-b border-blue-400/20 px-5">
        <Logo showTagline inverted />
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-5">
        {navSections.map((section) => (
          <div key={section.title}>
            <p className="mb-2 px-3 text-[11px] font-bold tracking-wider text-blue-200/80 uppercase">
              {section.title}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon
                const active = isActive(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                      active
                        ? 'bg-white text-[#1E3A8A] font-semibold shadow-md shadow-blue-950/25'
                        : 'text-blue-100 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#2563EB]' : 'text-blue-200'}`} />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-blue-400/20 bg-blue-950/30 p-4">
        <div className="mb-3 flex items-center gap-3 px-1.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-300/40 bg-blue-500 text-sm font-bold text-white shadow-sm">
            {user?.email?.[0]?.toUpperCase() ?? 'A'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {user?.email ?? 'Anissyah'}
            </p>
            <p className="truncate text-xs text-blue-200">Pengguna ANISORA</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-300/30 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition-all duration-200 hover:border-red-300/50 hover:bg-red-500/80"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen overflow-hidden bg-[#EBF3FF] dark:bg-[#091326]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-blue-950/50 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 transform transition-transform duration-300 ease-out lg:hidden ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      <aside className="hidden h-full w-72 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      <div className="flex h-full min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-blue-200/80 bg-white/90 px-4 backdrop-blur-md dark:border-blue-900/60 dark:bg-[#0F1E3C]/90 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-blue-200 bg-blue-50 p-2 text-[#1E3A8A] transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-bold text-[#172554] dark:text-blue-50 lg:text-lg">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleDarkMode}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-50/80 text-[#1E3A8A] transition-colors hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200 dark:hover:bg-blue-900"
              aria-label="Ubah tema warna"
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] text-xs font-bold text-white shadow-sm">
              {user?.email?.[0]?.toUpperCase() ?? 'A'}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-gradient-to-br from-[#EBF3FF] via-[#E2EEFF] to-[#DBEAFE] p-4 dark:from-[#091326] dark:via-[#0B1830] dark:to-[#0E1E3B] lg:p-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  )
}