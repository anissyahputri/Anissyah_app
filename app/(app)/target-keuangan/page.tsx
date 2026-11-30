'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import {
  formatRupiah,
  maskRupiah,
  unmaskRupiah,
  todayWIB,
} from '@/lib/format'
import {
  Target,
  Plus,
  Trash2,
  Edit3,
  PlusCircle,
  CheckCircle2,
  Calendar,
  X,
} from 'lucide-react'

interface GoalItem {
  id: string
  name: string
  target_amount: number
  current_amount: number
  deadline: string // YYYY-MM-DD
  note: string
}

function monthsBetween(fromISO: string, toISO: string): number {
  const [y1, m1] = fromISO.split('-').map(Number)
  const [y2, m2] = toISO.split('-').map(Number)
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1))
}

export default function TargetKeuanganPage() {
  const [goals, setGoals] = useState<GoalItem[]>([])
  const [userId, setUserId] = useState<string>('guest')
  const [dbSupported, setDbSupported] = useState(false)
  const [loading, setLoading] = useState(true)

  const [openModal, setOpenModal] = useState(false)
  const [editing, setEditing] = useState<GoalItem | null>(null)
  const [topupGoal, setTopupGoal] = useState<GoalItem | null>(null)
  const [topupAmount, setTopupAmount] = useState('')

  const [name, setName] = useState('')
  const [targetStr, setTargetStr] = useState('')
  const [currentStr, setCurrentStr] = useState('')
  const [deadline, setDeadline] = useState('')
  const [note, setNote] = useState('')

  const supabase = useMemo(() => createClient(), [])
  const storageKey = (uid: string) => `keuangan_goals_${uid}`

  const loadGoals = useCallback(async () => {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const uid = user?.id || 'guest'
    setUserId(uid)

    const { data: rows, error } = await supabase
      .from('financial_goals')
      .select('*')
      .order('deadline', { ascending: true })

    if (!error && rows) {
      setDbSupported(true)
      setGoals(
        rows.map((r: any) => ({
          id: r.id,
          name: r.name,
          target_amount: Number(r.target_amount || 0),
          current_amount: Number(r.current_amount || 0),
          deadline: r.deadline || todayWIB(),
          note: r.note || '',
        }))
      )
    } else {
      setDbSupported(false)
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(storageKey(uid))
          if (raw) setGoals(JSON.parse(raw))
        } catch {
          /* ignore */
        }
      }
    }
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    loadGoals()
  }, [loadGoals])

  const persistLocal = (next: GoalItem[]) => {
    setGoals(next)
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey(userId), JSON.stringify(next))
    }
  }

  const openAdd = () => {
    setEditing(null)
    setName('')
    setTargetStr('')
    setCurrentStr('0')
    const d = new Date()
    d.setMonth(d.getMonth() + 6)
    setDeadline(d.toISOString().slice(0, 10))
    setNote('')
    setOpenModal(true)
  }

  const openEdit = (g: GoalItem) => {
    setEditing(g)
    setName(g.name)
    setTargetStr(maskRupiah(String(g.target_amount)))
    setCurrentStr(maskRupiah(String(g.current_amount)))
    setDeadline(g.deadline)
    setNote(g.note)
    setOpenModal(true)
  }

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    const target_amount = unmaskRupiah(targetStr)
    const current_amount = unmaskRupiah(currentStr)
    if (!name.trim() || target_amount <= 0) return

    if (dbSupported && userId !== 'guest') {
      if (editing) {
        await supabase
          .from('financial_goals')
          .update({
            name: name.trim(),
            target_amount,
            current_amount,
            deadline,
            note: note.trim(),
          })
          .eq('id', editing.id)
      } else {
        await supabase.from('financial_goals').insert({
          user_id: userId,
          name: name.trim(),
          target_amount,
          current_amount,
          deadline,
          note: note.trim(),
        })
      }
      await loadGoals()
    } else {
      if (editing) {
        persistLocal(
          goals.map((g) =>
            g.id === editing.id
              ? {
                  ...g,
                  name: name.trim(),
                  target_amount,
                  current_amount,
                  deadline,
                  note: note.trim(),
                }
              : g
          )
        )
      } else {
        const newGoal: GoalItem = {
          id: crypto.randomUUID(),
          name: name.trim(),
          target_amount,
          current_amount,
          deadline,
          note: note.trim(),
        }
        persistLocal([...goals, newGoal])
      }
    }

    setOpenModal(false)
  }

  const handleTopup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!topupGoal) return
    const delta = unmaskRupiah(topupAmount)
    if (delta <= 0) return
    const updatedAmount = topupGoal.current_amount + delta

    if (dbSupported && userId !== 'guest') {
      await supabase
        .from('financial_goals')
        .update({ current_amount: updatedAmount })
        .eq('id', topupGoal.id)
      await loadGoals()
    } else {
      persistLocal(
        goals.map((g) =>
          g.id === topupGoal.id ? { ...g, current_amount: updatedAmount } : g
        )
      )
    }

    setTopupGoal(null)
    setTopupAmount('')
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus target keuangan ini?')) return
    if (dbSupported && userId !== 'guest') {
      await supabase.from('financial_goals').delete().eq('id', id)
      await loadGoals()
    } else {
      persistLocal(goals.filter((g) => g.id !== id))
    }
  }

  const totalTarget = goals.reduce((s, g) => s + g.target_amount, 0)
  const totalSaved = goals.reduce((s, g) => s + g.current_amount, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400">
              <Target className="h-5 w-5" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Target Keuangan (Financial Goals)
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Rencanakan impian dan kebutuhan masa depan beserta simulasi cicilan tabungan bulanannya.
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Buat Target Baru
        </button>
      </div>

      {/* Ringkasan Target */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-indigo-700 dark:text-indigo-300">
            Total Nilai Target
          </p>
          <p className="mt-1.5 text-xl font-bold text-indigo-900 dark:text-indigo-200">
            {formatRupiah(totalTarget)}
          </p>
          <p className="mt-0.5 text-xs text-indigo-700/80 dark:text-indigo-300/80">
            {goals.length} target aktif direncanakan
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900/60 p-4">
          <p className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-300">
            Total Dana Terkumpul
          </p>
          <p className="mt-1.5 text-xl font-bold text-emerald-900 dark:text-emerald-200">
            {formatRupiah(totalSaved)}
          </p>
          <p className="mt-0.5 text-xs text-emerald-700/80 dark:text-emerald-300/80">
            {totalTarget > 0
              ? `${Math.min(Math.round((totalSaved / totalTarget) * 100), 100)}% tercapai secara keseluruhan`
              : 'Belum ada target'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-800 p-4">
          <p className="text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">
            Kekurangan Dana
          </p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
            {formatRupiah(Math.max(0, totalTarget - totalSaved))}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {goals.filter((g) => g.current_amount >= g.target_amount).length} target sudah lunas tercapai
          </p>
        </div>
      </div>

      {/* Daftar Kartu Target */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Memuat target keuangan...
        </div>
      ) : goals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-14 text-center space-y-3">
          <Target className="h-10 w-10 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Belum ada target keuangan yang dibuat
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Contoh target: Beli Laptop Kerja, Dana Liburan, Qurban Tahun Depan, Renovasi Rumah, atau Dana Pendidikan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {goals.map((g) => {
            const pct = Math.min(
              Math.round((g.current_amount / Math.max(1, g.target_amount)) * 100),
              100
            )
            const remaining = Math.max(0, g.target_amount - g.current_amount)
            const monthsLeft = monthsBetween(todayWIB(), g.deadline)
            const monthlyNeed = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0
            const achieved = remaining === 0

            return (
              <div
                key={g.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        {g.name}
                      </h3>
                      {achieved && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Tercapai!
                        </span>
                      )}
                    </div>
                    {g.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {g.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEdit(g)}
                      className="text-slate-400 hover:text-primary"
                      title="Ubah target"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(g.id)}
                      className="text-slate-400 hover:text-destructive"
                      title="Hapus target"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-sm mb-1.5">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatRupiah(g.current_amount)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                       dari {formatRupiah(g.target_amount)} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        achieved ? 'bg-emerald-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Target: {g.deadline}
                  </span>
                  {!achieved && (
                    <span>
                      Rekomendasi nabung:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {formatRupiah(monthlyNeed)}/bln
                      </strong>
                    </span>
                  )}
                </div>

                {!achieved && (
                  <button
                    onClick={() => {
                      setTopupGoal(g)
                      setTopupAmount('')
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/50 transition-colors"
                  >
                    <PlusCircle className="h-4 w-4" />
                    Tambah Tabungan ke Target Ini
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Buat / Ubah Target */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setOpenModal(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                {editing ? 'Ubah Target Keuangan' : 'Buat Target Keuangan'}
              </h3>
              <button
                onClick={() => setOpenModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nama Target
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Beli MacBook / Liburan Jepang"
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Target Nominal (Rp)
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  value={targetStr}
                  onChange={(e) => setTargetStr(maskRupiah(e.target.value))}
                  placeholder="15.000.000"
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Dana Sudah Terkumpul Saat Ini (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={currentStr}
                  onChange={(e) => setCurrentStr(maskRupiah(e.target.value))}
                  placeholder="0"
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Target Tanggal Tercapai
                </label>
                <input
                  required
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Catatan (Opsional)
                </label>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Disimpan di Rekening Tabungan BNI"
                  className="h-10 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenModal(false)}
                  className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary/90"
                >
                  Simpan Target
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah Progres Tabungan */}
      {topupGoal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          onClick={() => setTopupGoal(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1">
              Tambah Tabungan
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Target: <strong>{topupGoal.name}</strong>
            </p>
            <form onSubmit={handleTopup} className="space-y-4">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                  Rp
                </span>
                <input
                  autoFocus
                  required
                  type="text"
                  inputMode="numeric"
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(maskRupiah(e.target.value))}
                  placeholder="500.000"
                  className="h-11 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-4 text-base font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setTopupGoal(null)}
                  className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-emerald-600 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Tambahkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
