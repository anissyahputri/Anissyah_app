'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const accountSchema = z.object({
  name: z.string().min(1, 'Nama wajib diisi').max(60, 'Nama maksimal 60 karakter'),
  type: z.enum(['wallet', 'bank']),
  bank_name: z.string().optional().or(z.literal('')),
  purpose: z.enum(['general', 'emergency', 'savings', 'investment']),
  initial_balance: z.coerce.number().min(0, 'Saldo awal tidak boleh negatif'),
})

export type AccountFormValues = {
  name: string
  type: 'wallet' | 'bank'
  bank_name?: string
  purpose: 'general' | 'emergency' | 'savings' | 'investment'
  initial_balance: number | string
}

function revalidateAccountPaths() {
  revalidatePath('/sumber-dana')
  revalidatePath('/ringkasan')
  revalidatePath('/analisis')
  revalidatePath('/pemasukan')
  revalidatePath('/pengeluaran')
  revalidatePath('/transfer')
}

export async function createAccount(values: AccountFormValues) {
  const supabase = createClient()

  const cleanedBalance =
    typeof values.initial_balance === 'string'
      ? Number(values.initial_balance.replace(/\D/g, ''))
      : values.initial_balance

  const parsed = accountSchema.safeParse({
    ...values,
    initial_balance: cleanedBalance,
  })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors }
  }

  const { name, type, bank_name, purpose, initial_balance } = parsed.data

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { error: { _form: ['Sesi login habis, silakan login ulang'] } }
  }

  const { error } = await supabase.from('accounts').insert({
    user_id: user.id,
    name: name.trim(),
    type,
    bank_name: bank_name?.trim() || null,
    purpose,
    initial_balance,
  })

  if (error) {
    return { error: { _form: [error.message] } }
  }

  revalidateAccountPaths()
  return { success: true }
}

export async function updateAccount(id: string, values: AccountFormValues) {
  const supabase = createClient()

  const cleanedBalance =
    typeof values.initial_balance === 'string'
      ? Number(values.initial_balance.replace(/\D/g, ''))
      : values.initial_balance

  const parsed = accountSchema.safeParse({
    ...values,
    initial_balance: cleanedBalance,
  })
  if (!parsed.success) {
    return { error: parsed.error.flatten().fieldErrors }
  }

  const { name, type, bank_name, purpose, initial_balance } = parsed.data

  const { error } = await supabase
    .from('accounts')
    .update({
      name: name.trim(),
      type,
      bank_name: bank_name?.trim() || null,
      purpose,
      initial_balance,
    })
    .eq('id', id)

  if (error) {
    return { error: { _form: [error.message] } }
  }

  revalidateAccountPaths()
  return { success: true }
}

export async function deleteAccount(id: string) {
  const supabase = createClient()

  const { data: tx } = await supabase
    .from('transactions')
    .select('id')
    .eq('account_id', id)
    .limit(1)

  if (tx && tx.length > 0) {
    return {
      error:
        'Sumber dana sudah memiliki transaksi. Nonaktifkan sumber dana alih-alih menghapus.',
    }
  }

  const { error } = await supabase.from('accounts').delete().eq('id', id)
  if (error) {
    return { error: error.message }
  }

  revalidateAccountPaths()
  return { success: true }
}

export async function toggleAccountStatus(id: string, is_active: boolean) {
  const supabase = createClient()
  const { error } = await supabase
    .from('accounts')
    .update({ is_active })
    .eq('id', id)
  if (error) {
    return { error: error.message }
  }
  revalidateAccountPaths()
  return { success: true }
}
