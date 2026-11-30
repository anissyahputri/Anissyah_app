'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { parseTanggal } from '@/lib/format'
import { z } from 'zod'

const transferSchema = z.object({
  from_account_id: z.string().uuid('Sumber dana asal wajib dipilih'),
  to_account_id: z.string().uuid('Sumber dana tujuan wajib dipilih'),
  amount: z.coerce
    .number()
    .int('Nominal harus bilangan bulat')
    .positive('Nominal harus lebih dari 0'),
  admin_fee: z.coerce.number().int().min(0, 'Biaya admin tidak boleh negatif').default(0),
  tgl: z.string().min(1, 'Tanggal wajib diisi'),
  jam: z.string().min(1, 'Jam wajib diisi'),
  note: z.string().max(180, 'Catatan maksimal 180 karakter').optional().or(z.literal('')),
})

export type TransferFormValues = {
  from_account_id: string
  to_account_id: string
  amount: number | string
  admin_fee?: number | string
  tgl: string
  jam: string
  note?: string
}

async function ensureTransferCategory(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  type: 'income' | 'expense',
  name: string
): Promise<string | null> {
  // Cari kategori transfer milik user atau bawaan
  const { data: existing } = await supabase
    .from('categories')
    .select('id, name')
    .eq('type', type)
    .eq('name', name)
    .limit(1)

  if (existing && existing.length > 0) {
    return existing[0].id
  }

  // Buat kategori Transfer otomatis untuk user ini
  const { data: created } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      type,
      name,
      sort_order: 99,
    })
    .select('id')
    .single()

  if (created?.id) return created.id

  // Fallback ke kategori 'Lain-lain' jika gagal
  const { data: fallback } = await supabase
    .from('categories')
    .select('id')
    .eq('type', type)
    .eq('name', 'Lain-lain')
    .limit(1)

  return fallback?.[0]?.id ?? null
}

export async function createTransfer(values: TransferFormValues) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Sesi login berakhir, silakan masuk kembali.' }
  }

  const cleanedAmount =
    typeof values.amount === 'string'
      ? Number(values.amount.replace(/\D/g, ''))
      : values.amount
  const cleanedFee =
    typeof values.admin_fee === 'string'
      ? Number(values.admin_fee.replace(/\D/g, ''))
      : values.admin_fee ?? 0

  const parsed = transferSchema.safeParse({
    ...values,
    amount: cleanedAmount,
    admin_fee: cleanedFee,
  })

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors
    const firstMsg = Object.values(flat).flat()[0]
    return { error: firstMsg || 'Data transfer tidak valid.' }
  }

  const { from_account_id, to_account_id, amount, admin_fee, tgl, jam, note } =
    parsed.data

  if (from_account_id === to_account_id) {
    return { error: 'Sumber dana asal dan tujuan tidak boleh sama.' }
  }

  // Ambil info nama akun
  const { data: accs } = await supabase
    .from('accounts')
    .select('id, name')
    .in('id', [from_account_id, to_account_id])

  const fromAcc = accs?.find((a) => a.id === from_account_id)
  const toAcc = accs?.find((a) => a.id === to_account_id)
  if (!fromAcc || !toAcc) {
    return { error: 'Sumber dana tidak ditemukan.' }
  }

  const [outCatId, inCatId] = await Promise.all([
    ensureTransferCategory(supabase, user.id, 'expense', 'Transfer Keluar'),
    ensureTransferCategory(supabase, user.id, 'income', 'Transfer Masuk'),
  ])

  if (!outCatId || !inCatId) {
    return { error: 'Gagal menyiapkan kategori transfer.' }
  }

  const occurred_at = parseTanggal(tgl, jam)
  const refCode = Math.random().toString(36).substring(2, 8).toUpperCase()
  const extraNote = note?.trim() ? ` — ${note.trim()}` : ''

  const rowsToInsert: Array<{
    user_id: string
    account_id: string
    category_id: string
    type: 'income' | 'expense'
    amount: number
    occurred_at: string
    note: string
  }> = [
    {
      user_id: user.id,
      account_id: from_account_id,
      category_id: outCatId,
      type: 'expense',
      amount,
      occurred_at,
      note: `[TRANSFER#${refCode}] Ke ${toAcc.name}${extraNote}`,
    },
    {
      user_id: user.id,
      account_id: to_account_id,
      category_id: inCatId,
      type: 'income',
      amount,
      occurred_at,
      note: `[TRANSFER#${refCode}] Dari ${fromAcc.name}${extraNote}`,
    },
  ]

  // Jika ada biaya admin transfer, catat sebagai pengeluaran murni pada akun asal
  if (admin_fee > 0) {
    const { data: lainCat } = await supabase
      .from('categories')
      .select('id')
      .eq('type', 'expense')
      .eq('name', 'Lain-lain')
      .limit(1)

    const feeCatId = lainCat?.[0]?.id ?? outCatId
    rowsToInsert.push({
      user_id: user.id,
      account_id: from_account_id,
      category_id: feeCatId,
      type: 'expense',
      amount: admin_fee,
      occurred_at,
      note: `Biaya admin transfer (#${refCode}) ke ${toAcc.name}`,
    })
  }

  const { error } = await supabase.from('transactions').insert(rowsToInsert)
  if (error) {
    return { error: error.message }
  }

  revalidatePath('/transfer')
  revalidatePath('/ringkasan')
  revalidatePath('/sumber-dana')
  revalidatePath('/pemasukan')
  revalidatePath('/pengeluaran')
  revalidatePath('/transaksi')
  revalidatePath('/laporan')

  return { success: true, refCode }
}

export async function deleteTransferByRef(refCode: string) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Sesi login berakhir.' }
  }

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', user.id)
    .or(`note.ilike.%[TRANSFER#${refCode}]%,note.ilike.%(#${refCode})%`)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/transfer')
  revalidatePath('/ringkasan')
  revalidatePath('/sumber-dana')
  revalidatePath('/transaksi')
  return { success: true }
}
