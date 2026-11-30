'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const categorySchema = z.object({
  name: z
    .string()
    .min(1, 'Nama kategori wajib diisi')
    .max(50, 'Nama kategori maksimal 50 karakter'),
  type: z.enum(['income', 'expense']),
  sort_order: z.coerce.number().int().min(0).default(10),
})

export type CategoryFormValues = {
  name: string
  type: 'income' | 'expense'
  sort_order?: number
}

function revalidateCategoryPaths() {
  revalidatePath('/kategori')
  revalidatePath('/pemasukan')
  revalidatePath('/pengeluaran')
  revalidatePath('/transaksi')
  revalidatePath('/anggaran')
  revalidatePath('/ringkasan')
}

export async function createCategory(values: CategoryFormValues) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Sesi login berakhir, silakan masuk kembali.' }
  }

  const parsed = categorySchema.safeParse(values)
  if (!parsed.success) {
    return {
      error:
        parsed.error.flatten().fieldErrors.name?.[0] || 'Input kategori tidak valid',
    }
  }

  const { name, type, sort_order } = parsed.data

  const { error } = await supabase.from('categories').insert({
    user_id: user.id,
    name: name.trim(),
    type,
    sort_order,
  })

  if (error) {
    if (error.code === '23505') {
      return { error: 'Nama kategori tersebut sudah ada pada tipe ini.' }
    }
    return { error: error.message }
  }

  revalidateCategoryPaths()
  return { success: true }
}

export async function updateCategory(id: string, name: string, sort_order = 10) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Sesi login berakhir, silakan masuk kembali.' }
  }

  const trimmed = name.trim()
  if (!trimmed || trimmed.length > 50) {
    return { error: 'Nama kategori wajib diisi (maks. 50 karakter).' }
  }

  const { error } = await supabase
    .from('categories')
    .update({ name: trimmed, sort_order })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    return { error: error.message }
  }

  revalidateCategoryPaths()
  return { success: true }
}

export async function deleteCategory(id: string) {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Sesi login berakhir, silakan masuk kembali.' }
  }

  const { data: tx } = await supabase
    .from('transactions')
    .select('id')
    .eq('category_id', id)
    .limit(1)

  if (tx && tx.length > 0) {
    return {
      error:
        'Kategori ini sudah dipakai pada transaksi sehingga tidak dapat dihapus.',
    }
  }

  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    return { error: error.message }
  }

  revalidateCategoryPaths()
  return { success: true }
}
