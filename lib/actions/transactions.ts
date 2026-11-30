'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { parseTanggal } from '@/lib/format'
import { z } from 'zod'

const transactionSchema = z.object({
  account_id: z.string().uuid('Sumber dana wajib dipilih'),
  amount: z.coerce
    .number({ invalid_type_error: 'Jumlah harus berupa angka' })
    .int('Jumlah harus bilangan bulat')
    .positive('Jumlah harus lebih dari 0'),
  category_id: z.string().uuid('Kategori wajib dipilih'),
  tgl: z.string().min(1, 'Tanggal wajib diisi'),
  jam: z.string().min(1, 'Jam wajib diisi'),
  note: z.string().max(255, 'Catatan maksimal 255 karakter').optional().or(z.literal('')),
})

export type TransactionFormValues = {
  account_id: string
  amount: number | string
  category_id: string
  tgl: string
  jam: string
  note?: string
}

function revalidateAllFinancePaths() {
  revalidatePath('/ringkasan')
  revalidatePath('/pemasukan')
  revalidatePath('/pengeluaran')
  revalidatePath('/transaksi')
  revalidatePath('/transfer')
  revalidatePath('/analisis')
  revalidatePath('/anggaran')
  revalidatePath('/laporan')
  revalidatePath('/sumber-dana')
}

export async function createTransaction(
  type: 'income' | 'expense',
  values: TransactionFormValues
) {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: { _form: ['Sesi login berakhir, silakan masuk kembali.'] } }
  }

  const cleanedAmount =
    typeof values.amount === 'string'
      ? Number(values.amount.replace(/\D/g, ''))
      : values.amount

  const parsed = transactionSchema.safeParse({
    ...values,
    amount: cleanedAmount,
  })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors }
  }

  const { account_id, amount, category_id, tgl, jam, note } = parsed.data
  const occurred_at = parseTanggal(tgl, jam)

  const { data: category } = await supabase
    .from('categories')
    .select('type')
    .eq('id', category_id)
    .single()

  if (!category || category.type !== type) {
    return { error: { _form: ['Kategori tidak sesuai dengan tipe transaksi.'] } }
  }

  const { error } = await supabase.from('transactions').insert({
    user_id: user.id,
    account_id,
    category_id,
    type,
    amount,
    occurred_at,
    note: note || null,
  })

  if (error) {
    return { error: { _form: [error.message] } }
  }

  revalidateAllFinancePaths()
  return { success: true }
}

const updateTransactionSchema = transactionSchema.extend({
  id: z.string().uuid(),
})

export async function updateTransaction(
  id: string,
  type: 'income' | 'expense',
  values: TransactionFormValues
) {
  const supabase = createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: { _form: ['Sesi login berakhir, silakan masuk kembali.'] } }
  }

  const cleanedAmount =
    typeof values.amount === 'string'
      ? Number(values.amount.replace(/\D/g, ''))
      : values.amount

  const parsed = updateTransactionSchema.safeParse({
    ...values,
    amount: cleanedAmount,
    id,
  })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors }
  }

  const { account_id, amount, category_id, tgl, jam, note } = parsed.data
  const occurred_at = parseTanggal(tgl, jam)

  const { data: category } = await supabase
    .from('categories')
    .select('type')
    .eq('id', category_id)
    .single()

  if (!category || category.type !== type) {
    return { error: { _form: ['Kategori tidak sesuai dengan tipe transaksi.'] } }
  }

  const { error } = await supabase
    .from('transactions')
    .update({
      account_id,
      category_id,
      type,
      amount,
      occurred_at,
      note: note || null,
    })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    return { error: { _form: [error.message] } }
  }

  revalidateAllFinancePaths()
  return { success: true }
}

export async function deleteTransaction(id: string) {
  const supabase = createClient()
  const { error } = await supabase.from('transactions').delete().eq('id', id)
  if (error) {
    return { error: error.message }
  }
  revalidateAllFinancePaths()
  return { success: true }
}
