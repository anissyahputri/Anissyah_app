import { createClient } from '@/lib/supabase/server'
import RingkasanClient, {
  type AccountBalanceItem,
  type RingkasanTxItem,
} from '@/components/RingkasanClient'

export const metadata = {
  title: 'Ringkasan Keuangan | Aplikasi Keuangan Personal',
}

export default async function RingkasanPage() {
  const supabase = createClient()

  const [balancesRes, txRes] = await Promise.all([
    supabase
      .from('account_balances')
      .select('*')
      .order('name', { ascending: true }),
    supabase
      .from('transactions')
      .select(
        'id, type, amount, occurred_at, note, categories(name), accounts(name)'
      )
      .order('occurred_at', { ascending: false }),
  ])

  const accounts: AccountBalanceItem[] = (balancesRes.data ?? []).map((r: any) => ({
    id: r.id,
    name: r.name,
    type: r.type,
    bank_name: r.bank_name ?? null,
    purpose: r.purpose,
    is_active: Boolean(r.is_active),
    initial_balance: Number(r.initial_balance || 0),
    balance: Number(r.balance || 0),
  }))

  const transactions: RingkasanTxItem[] = (txRes.data ?? []).map((t: any) => ({
    id: t.id,
    type: t.type,
    amount: Number(t.amount || 0),
    occurred_at: t.occurred_at,
    note: t.note ?? null,
    kategori: Array.isArray(t.categories)
      ? t.categories[0]?.name || '-'
      : t.categories?.name || '-',
    sumber: Array.isArray(t.accounts)
      ? t.accounts[0]?.name || '-'
      : t.accounts?.name || '-',
  }))

  return <RingkasanClient accounts={accounts} transactions={transactions} />
}
