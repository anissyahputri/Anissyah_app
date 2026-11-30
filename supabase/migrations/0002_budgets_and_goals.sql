-- Migrasi Opsional 0002: Tabel Anggaran Bulanan & Target Keuangan
-- Catatan: Aplikasi sudah bekerja otomatis menggunakan penyimpanan lokal jika migrasi ini belum dijalankan.
-- Jalankan SQL ini di Supabase SQL Editor apabila ingin menyinkronkan Anggaran & Target lintas perangkat.

create table if not exists public.monthly_budgets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  month_ym    text not null check (month_ym ~ '^\d{4}-\d{2}$'),
  amount      bigint not null check (amount > 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, category_id, month_ym)
);

create table if not exists public.financial_goals (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 80),
  target_amount  bigint not null check (target_amount > 0),
  current_amount bigint not null default 0 check (current_amount >= 0),
  deadline       date not null,
  note           text default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.monthly_budgets enable row level security;
alter table public.financial_goals enable row level security;

create policy monthly_budgets_own on public.monthly_budgets for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy financial_goals_own on public.financial_goals for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
