-- ENUM
create type account_type      as enum ('wallet', 'bank');
create type fund_purpose      as enum ('general', 'emergency', 'savings', 'investment');
create type transaction_type  as enum ('income', 'expense');

-- PROFILES
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text,
  created_at timestamptz not null default now()
);

-- ACCOUNTS (sumber dana)
create table public.accounts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  name            text not null check (char_length(name) between 1 and 60),
  type            account_type not null,
  bank_name       text,
  purpose         fund_purpose not null default 'general',
  initial_balance bigint not null default 0 check (initial_balance >= 0),
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, name)
);
create index accounts_user_idx on public.accounts(user_id);

-- CATEGORIES
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references auth.users(id) on delete cascade,  -- NULL = bawaan
  type       transaction_type not null,
  name       text not null,
  sort_order int not null default 0,
  unique nulls not distinct (user_id, type, name),
  unique (id, type)                                  -- untuk FK komposit
);

-- TRANSACTIONS
create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  account_id  uuid not null references public.accounts(id) on delete restrict,
  category_id uuid not null,
  type        transaction_type not null,
  amount      bigint not null check (amount > 0),
  occurred_at timestamptz not null default now(),    -- waktu kejadian (input pengguna)
  note        text check (char_length(note) <= 255),
  created_at  timestamptz not null default now(),    -- waktu pencatatan (otomatis)
  updated_at  timestamptz not null default now(),
  foreign key (category_id, type) references public.categories(id, type)
);
create index tx_user_date_idx    on public.transactions(user_id, occurred_at desc);
create index tx_account_idx      on public.transactions(account_id);
create index tx_user_type_idx    on public.transactions(user_id, type, occurred_at desc);

-- updated_at otomatis
create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger accounts_updated     before update on public.accounts     for each row execute function public.set_updated_at();
create trigger transactions_updated before update on public.transactions for each row execute function public.set_updated_at();

-- Buat profil otomatis saat user baru terdaftar
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- KATEGORI BAWAAN
insert into public.categories (user_id, type, name, sort_order) values
  (null, 'expense', 'Kebutuhan Pribadi', 1),
  (null, 'expense', 'Kesehatan',         2),
  (null, 'expense', 'Makan Minum',       3),
  (null, 'expense', 'Transportasi',      4),
  (null, 'expense', 'Lain-lain',         5),
  (null, 'income',  'Gaji',                 1),
  (null, 'income',  'Penghasilan Tambahan', 2),
  (null, 'income',  'Lain-lain',            3);

-- VIEW: saldo per sumber dana
create view public.account_balances with (security_invoker = true) as
select a.id, a.user_id, a.name, a.type, a.bank_name, a.purpose, a.is_active, a.initial_balance,
       a.initial_balance + coalesce(sum(case t.type when 'income' then t.amount else -t.amount end), 0) as balance
from public.accounts a
left join public.transactions t on t.account_id = a.id
group by a.id;

-- FUNGSI: arus kas bulanan dalam satu tahun (untuk bar chart)
create function public.monthly_cashflow(p_year int)
returns table (month int, income bigint, expense bigint)
language sql stable security invoker as $$
  select m,
         coalesce(sum(t.amount) filter (where t.type = 'income'), 0)::bigint,
         coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)::bigint
  from generate_series(1, 12) m
  left join public.transactions t
    on extract(month from t.occurred_at at time zone 'Asia/Jakarta') = m
   and extract(year  from t.occurred_at at time zone 'Asia/Jakarta') = p_year
  group by m order by m;
$$;

-- FUNGSI: distribusi pengeluaran per kategori (untuk pie chart)
create function public.expense_distribution(p_start timestamptz, p_end timestamptz)
returns table (category text, total bigint, percentage numeric)
language sql stable security invoker as $$
  with s as (
    select c.name, sum(t.amount)::bigint as total
    from public.transactions t join public.categories c on c.id = t.category_id
    where t.type = 'expense' and t.occurred_at >= p_start and t.occurred_at < p_end
    group by c.name)
  select name, total, round(total * 100.0 / nullif(sum(total) over (), 0), 1) from s order by total desc;
$$;

-- ROW LEVEL SECURITY
alter table public.profiles     enable row level security;
alter table public.accounts     enable row level security;
alter table public.categories   enable row level security;
alter table public.transactions enable row level security;

create policy profiles_own on public.profiles for all
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy accounts_own on public.accounts for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy transactions_own on public.transactions for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy categories_read on public.categories for select
  using (user_id is null or user_id = (select auth.uid()));
create policy categories_write on public.categories for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
