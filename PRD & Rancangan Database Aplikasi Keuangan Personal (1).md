# PRD & Rancangan Database: Aplikasi Keuangan Personal

Stack: Next.js (App Router) + Supabase (Auth, Postgres, RLS) | Versi 1.0 | 16/11/2026

## 1. Ringkasan Produk

Aplikasi web untuk mencatat pemasukan dan pengeluaran pribadi dengan sumber dana **Dompet** dan **Rekening/Bank**. Aplikasi juga menilai kesehatan keuangan pengguna lewat *Financial Health Score* berdasarkan urutan prioritas: **dana darurat → tabungan → investasi**.

**Tujuan**

- Mencatat transaksi cepat dengan tanggal dan jam (dd/mm/yyyy HH:mm).
- Mengetahui saldo tiap sumber dana dan total saldo.
- Melihat arus kas setahun dan distribusi pengeluaran.
- Mengetahui apakah dana darurat dan tabungan sudah sesuai target.

**Di luar cakupan versi 1.0**: transfer antar rekening, multi-mata uang, budget bulanan, transaksi berulang, import mutasi bank, aplikasi mobile native.

## 2. Aturan Umum

| Aspek | Aturan |
| --- | --- |
| Format uang | `Rp 9.000.000,-` (titik pemisah ribuan, akhiran `,-`). Disimpan sebagai bilangan bulat (`bigint`, satuan rupiah), tidak ada desimal. |
| Format tanggal | Tampilan `dd/mm/yyyy HH:mm` (24 jam), zona waktu `Asia/Jakarta` (WIB). Disimpan sebagai `timestamptz` (UTC). |
| Waktu pencatatan | Dua waktu disimpan: `occurred_at` (kapan transaksi terjadi, diisi pengguna, default sekarang) dan `created_at` (kapan data dicatat sistem, otomatis). |
| Input uang | Saat mengetik, angka otomatis diberi titik pemisah (`9000000` menjadi `9.000.000`). Nilai yang dikirim ke server tetap angka murni. |
| Bahasa | Bahasa Indonesia. |

## 3. Pengguna & Skenario Utama

Pengguna tunggal per akun (personal). Data tiap pengguna terisolasi penuh lewat Row Level Security.

1. Pengguna login, lalu melihat Ringkasan.
2. Menambah sumber dana (Dompet, rekening bank) beserta saldo awal.
3. Mencatat pengeluaran/pemasukan dengan memilih sumber dana, kategori, tanggal-jam, dan catatan.
4. Membuka Analisis untuk melihat skor kesehatan keuangan dan grafik.
5. Mengedit sumber dana (nama, tipe, peruntukan) kapan saja.

## 4. Arsitektur & Teknologi

- **Next.js 14/15 App Router** + TypeScript, Server Components untuk membaca data, Server Actions untuk simpan/ubah/hapus.
- **Supabase**: Auth (email + password), Postgres, RLS. Paket `@supabase/ssr` untuk sesi berbasis cookie.
- **Middleware** Next.js memblokir semua halaman selain `/login` bagi pengguna yang belum login.
- **UI**: Tailwind CSS + shadcn/ui. **Grafik**: Recharts. **Form**: react-hook-form + zod. **Tanggal**: date-fns + date-fns-tz.
- Hosting: Vercel + Supabase Cloud.

**Variabel lingkungan**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

**Struktur folder**

```
app/
  login/page.tsx
  (app)/layout.tsx            # sidebar + guard sesi
  (app)/ringkasan/page.tsx
  (app)/transaksi/page.tsx    # tab Pengeluaran | Pemasukan
  (app)/analisis/page.tsx
  (app)/sumber-dana/page.tsx
lib/
  supabase/{client,server,middleware}.ts
  format.ts                   # formatRupiah, formatTanggal
  health-score.ts
middleware.ts
supabase/
  migrations/0001_init.sql
  seed.sql
```

## 5. Kebutuhan Fungsional

### 5.1 Login (Autentikasi)

- **FR-AUTH-1** Halaman `/login` dengan email dan password (Supabase Auth). Registrasi dapat dimatikan di dashboard Supabase bila aplikasi hanya untuk pemakaian pribadi.
- **FR-AUTH-2** Pengguna belum login yang membuka halaman lain diarahkan ke `/login`; setelah login diarahkan ke `/ringkasan`.
- **FR-AUTH-3** Tombol Keluar mengakhiri sesi.
- **FR-AUTH-4** Pesan error jelas: "Email atau password salah".
- **FR-AUTH-5** Saat pengguna baru dibuat, trigger database otomatis membuat baris `profiles` dan kategori default tersedia (lihat bagian 7).

### 5.2 Sumber Dana (Dompet & Rekening/Bank)

- **FR-ACC-1** CRUD sumber dana dengan field: nama, tipe (`wallet` = Dompet, `bank` = Rekening/Bank), nama bank (opsional), saldo awal, peruntukan, status aktif.
- **FR-ACC-2** **Peruntukan** (`purpose`): `general` (harian), `emergency` (dana darurat), `savings` (tabungan), `investment` (investasi). Ini yang menentukan angka Dana Darurat dan Dana Tabungan di Ringkasan dan Analisis.
- **FR-ACC-3** Semua field dapat diedit setelah dibuat. Mengubah saldo awal langsung memengaruhi saldo terhitung.
- **FR-ACC-4** Saldo = saldo awal + total pemasukan - total pengeluaran pada sumber dana tersebut (dihitung dari view, tidak disimpan).
- **FR-ACC-5** Sumber dana yang sudah punya transaksi tidak dapat dihapus, hanya dinonaktifkan (`is_active = false`).

### 5.3 Menu Transaksi: Pengeluaran

- **FR-EXP-1** Form: sumber dana (wajib), jumlah (wajib, > 0), kategori (wajib), tanggal dan jam `dd/mm/yyyy HH:mm` (default saat ini), catatan (opsional, maks 255 karakter).
- **FR-EXP-2** Kategori: **Kebutuhan Pribadi, Kesehatan, Makan Minum, Transportasi, Lain-lain**.
- **FR-EXP-3** Daftar pengeluaran terurut terbaru, dengan filter bulan, kategori, dan sumber dana, serta pagination 20 data per halaman.
- **FR-EXP-4** Ubah dan hapus transaksi (hapus dengan dialog konfirmasi).

### 5.4 Menu Transaksi: Pemasukan

- **FR-INC-1** Form sama dengan pengeluaran; sumber dana menjadi tujuan masuknya uang.
- **FR-INC-2** Kategori: **Gaji, Penghasilan Tambahan, Lain-lain**.
- **FR-INC-3** Daftar, filter, ubah, hapus seperti FR-EXP-3 dan FR-EXP-4.

### 5.5 Menu Ringkasan

Kartu dan daftar yang ditampilkan:

1. **Total Saldo**: jumlah saldo semua sumber dana aktif.
2. **Pemasukan Bulan Ini**.
3. **Pengeluaran Bulan Ini**.
4. **Dana Darurat**: jumlah saldo sumber dana berperuntukan `emergency`, dengan progres terhadap target.
5. **Dana Tabungan**: jumlah saldo sumber dana berperuntukan `savings`, dengan progres terhadap target.
6. **10 Transaksi Terakhir** (pemasukan dan pengeluaran digabung, terurut `occurred_at` terbaru). Pemasukan berwarna hijau dengan tanda `+`, pengeluaran merah dengan tanda `-`.
7. Daftar saldo per sumber dana.

> Asumsi: "10 transaksi pengeluaran dan pemasukan" dibaca sebagai 10 transaksi terbaru gabungan. Jika yang diinginkan 10 pengeluaran + 10 pemasukan terpisah, cukup dua query `limit 10`.

### 5.6 Menu Analisis & Grafik

#### A. Financial Health Score

**Pemasukan bulanan acuan (P)** = rata-rata pemasukan 3 bulan kalender terakhir yang sudah berlalu. Jika belum ada data, pakai pemasukan bulan berjalan.

**Tahapan target (berurutan)**

| Tahap | Syarat | Target |
| --- | --- | --- |
| 1. Dana Darurat | Saldo `emergency` | Minimal 3 x P, ideal 6 x P |
| 2. Tabungan | Dibuka setelah dana darurat >= 3 x P | 24 x P |
| 3. Investasi | Dibuka setelah tabungan >= 24 x P | Tanpa target, hanya status "siap berinvestasi" |

**Rumus skor (0-100)**

```
skor_darurat   = min(dana_darurat / (6 x P), 1) x 50
skor_tabungan  = (dana_darurat >= 3 x P) ? min(tabungan / (24 x P), 1) x 30 : 0
rasio_sisa     = (pemasukan_bln_ini - pengeluaran_bln_ini) / pemasukan_bln_ini
skor_arus_kas  = clamp(rasio_sisa / 0.20, 0, 1) x 20     # sisa 20% = nilai penuh
SKOR           = round(skor_darurat + skor_tabungan + skor_arus_kas)
```

**Label**: 0-39 *Perlu Perhatian*, 40-69 *Cukup Sehat*, 70-89 *Sehat*, 90-100 *Sangat Sehat*.

Tampilan: gauge skor, tiga kartu tahap (Darurat, Tabungan, Investasi) berisi progress bar, nominal terkumpul vs target, dan sisa kekurangan. Tahap yang masih terkunci diberi ikon gembok dengan keterangan syarat. Sertakan satu kalimat saran otomatis, misalnya: "Dana darurat baru 2,1 bulan pemasukan. Tambah Rp 4.200.000,- untuk mencapai minimal 3 bulan."

#### B. Grafik Bar Arus Kas (1 Tahun)

- Bar chart berkelompok: Jan-Des, dua bar per bulan (Pemasukan hijau, Pengeluaran merah).
- Pemilih tahun (default tahun berjalan). Tooltip menampilkan nominal format Rupiah dan selisih bersih.

#### C. Grafik Pie Distribusi Pengeluaran

- Pie/donut per kategori pengeluaran untuk periode yang dipilih (bulan ini, 3 bulan, tahun ini).
- Setiap irisan menampilkan nama kategori, nominal, dan persentase. Kategori terbesar disorot dengan teks: "Pengeluaran terbesar: Makan Minum (42%, Rp 3.150.000,-)".

## 6. Kebutuhan Non-Fungsional

- **Keamanan**: RLS aktif di semua tabel; kunci `service_role` tidak pernah dipakai di sisi klien. Validasi input ganda (zod di server + constraint database).
- **Performa**: halaman Ringkasan dimuat di bawah 2 detik pada data 10.000 transaksi (indeks pada `user_id, occurred_at`).
- **Responsif**: mobile-first, form transaksi nyaman di layar 360px.
- **Aksesibilitas**: kontras warna memadai, tidak mengandalkan warna saja (ada tanda `+`/`-`).
- **Integritas**: transaksi tidak boleh mengarah ke kategori dengan tipe yang berbeda (dijaga foreign key komposit).

## 7. Rancangan Database

### 7.1 Relasi Antar Tabel

```
auth.users (Supabase)
  |-- 1:1  profiles
  |-- 1:N  accounts      (Dompet / Rekening Bank)
  |-- 1:N  categories    (user_id NULL = kategori bawaan sistem)
  '-- 1:N  transactions  ---> accounts (N:1), categories (N:1)

View  : account_balances
Fungsi: monthly_cashflow(year), expense_distribution(start, end)
```

### 7.2 Kamus Data

**profiles**: `id` (PK, FK auth.users), `full_name`, `created_at`.

**accounts**: `id`, `user_id`, `name`, `type` (wallet/bank), `bank_name`, `purpose` (general/emergency/savings/investment), `initial_balance` (bigint >= 0), `is_active`, `created_at`, `updated_at`.

**categories**: `id`, `user_id` (NULL = bawaan), `type` (income/expense), `name`, `sort_order`.

**transactions**: `id`, `user_id`, `account_id`, `category_id`, `type` (income/expense), `amount` (bigint > 0), `occurred_at` (timestamptz), `note`, `created_at` (waktu pencatatan), `updated_at`.

### 7.3 Migrasi: `supabase/migrations/0001_init.sql`

```sql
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
```

### 7.4 Query Kunci untuk Halaman

```sql
-- Total saldo, dana darurat, dana tabungan
select coalesce(sum(balance) filter (where is_active), 0)                           as total_saldo,
       coalesce(sum(balance) filter (where purpose = 'emergency' and is_active), 0) as dana_darurat,
       coalesce(sum(balance) filter (where purpose = 'savings'   and is_active), 0) as dana_tabungan
from account_balances;

-- Pemasukan & pengeluaran bulan ini (WIB)
select coalesce(sum(amount) filter (where type = 'income'), 0)  as pemasukan,
       coalesce(sum(amount) filter (where type = 'expense'), 0) as pengeluaran
from transactions
where occurred_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';

-- 10 transaksi terakhir
select t.id, t.type, t.amount, t.occurred_at, t.note, c.name as kategori, a.name as sumber
from transactions t
join categories c on c.id = t.category_id
join accounts   a on a.id = t.account_id
order by t.occurred_at desc limit 10;
```

## 8. Seed Database

File `supabase/seed.sql` dijalankan otomatis oleh `supabase db reset`. Seed membuat **satu akun demo**, empat sumber dana, dan sekitar 12 bulan transaksi.

**Akun demo**: email `demo@keuangan.test` | password `Demo12345!`

```sql
-- 1. USER DEMO (trigger handle_new_user otomatis membuat profil)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new)
values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-1111-1111-111111111111',
  'authenticated', 'authenticated', 'demo@keuangan.test',
  crypt('Demo12345!', gen_salt('bf')), now(),
  jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
  jsonb_build_object('full_name', 'Demo User'),
  now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
values (
  gen_random_uuid(),
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  jsonb_build_object('sub', '11111111-1111-1111-1111-111111111111', 'email', 'demo@keuangan.test'),
  'email', now(), now(), now());

-- 2. SUMBER DANA
insert into public.accounts (user_id, name, type, bank_name, purpose, initial_balance) values
  ('11111111-1111-1111-1111-111111111111', 'Dompet',        'wallet', null,  'general',   500000),
  ('11111111-1111-1111-1111-111111111111', 'BCA Utama',     'bank',   'BCA', 'general',   5000000),
  ('11111111-1111-1111-1111-111111111111', 'Dana Darurat',  'bank',   'BRI', 'emergency', 15000000),
  ('11111111-1111-1111-1111-111111111111', 'Tabungan',      'bank',   'BNI', 'savings',   20000000);

-- 3. PEMASUKAN 12 BULAN TERAKHIR
with tpl(cat, acc, note, base_amount, dom, hh, every) as (values
  ('Gaji',                 'BCA Utama', 'Gaji bulanan',       8500000, 1,  9, 1),
  ('Penghasilan Tambahan', 'BCA Utama', 'Proyek freelance',   1500000, 10, 14, 2),
  ('Lain-lain',            'Dompet',    'Hadiah / angpao',     300000, 17, 11, 4)
), rows as (
  select tpl.*, m,
         date_trunc('month', now()) - make_interval(months => m)
           + make_interval(days => dom - 1, hours => hh) as ts
  from tpl, generate_series(0, 11) m
  where m % tpl.every = 0
)
insert into public.transactions (user_id, account_id, category_id, type, amount, occurred_at, note)
select '11111111-1111-1111-1111-111111111111', a.id, c.id, 'income',
       r.base_amount + ((r.m * 7 + r.dom) % 4) * 50000, r.ts, r.note
from rows r
join public.accounts   a on a.user_id = '11111111-1111-1111-1111-111111111111' and a.name = r.acc
join public.categories c on c.user_id is null and c.type = 'income' and c.name = r.cat
where r.ts <= now();

-- 4. PENGELUARAN 12 BULAN TERAKHIR
with tpl(cat, acc, note, base_amount, dom, hh, every) as (values
  ('Makan Minum',       'Dompet',    'Makan siang',                 35000,  3, 12, 1),
  ('Makan Minum',       'Dompet',    'Kopi dan camilan',            30000,  7, 16, 1),
  ('Makan Minum',       'BCA Utama', 'Belanja bulanan supermarket', 850000, 5, 10, 1),
  ('Makan Minum',       'Dompet',    'Makan malam keluarga',        180000, 15, 19, 1),
  ('Transportasi',      'Dompet',    'Bensin motor',                100000, 4,  8, 1),
  ('Transportasi',      'BCA Utama', 'Ojek online',                 45000,  12, 18, 1),
  ('Kebutuhan Pribadi', 'BCA Utama', 'Listrik dan internet',        650000, 8, 11, 1),
  ('Kebutuhan Pribadi', 'BCA Utama', 'Perawatan diri',              150000, 14, 15, 1),
  ('Kebutuhan Pribadi', 'BCA Utama', 'Pakaian',                     400000, 21, 14, 3),
  ('Kesehatan',         'BCA Utama', 'Vitamin dan obat',            120000, 10, 10, 1),
  ('Kesehatan',         'BCA Utama', 'Cek kesehatan / dokter',      300000, 18,  9, 4),
  ('Lain-lain',         'Dompet',    'Hiburan / nonton',            100000, 22, 20, 1)
), rows as (
  select tpl.*, m,
         date_trunc('month', now()) - make_interval(months => m)
           + make_interval(days => dom - 1, hours => hh) as ts
  from tpl, generate_series(0, 11) m
  where m % tpl.every = 0
)
insert into public.transactions (user_id, account_id, category_id, type, amount, occurred_at, note)
select '11111111-1111-1111-1111-111111111111', a.id, c.id, 'expense',
       r.base_amount + ((r.m * 13 + r.dom) % 5) * 5000, r.ts, r.note
from rows r
join public.accounts   a on a.user_id = '11111111-1111-1111-1111-111111111111' and a.name = r.acc
join public.categories c on c.user_id is null and c.type = 'expense' and c.name = r.cat
where r.ts <= now();
```

**Catatan seed**

- Nilai rata-rata: pemasukan sekitar Rp 8,7 juta/bulan, pengeluaran sekitar Rp 3,2 juta/bulan, sehingga Dana Darurat (Rp 15 juta) masih di bawah target minimal 3 x P, cocok untuk menguji tampilan skor dan tahap terkunci.
- Seed memakai tanggal relatif terhadap `now()` sehingga grafik selalu terisi 12 bulan terakhir; transaksi yang tanggalnya belum tiba pada bulan berjalan otomatis dilewati.
- Untuk produksi, **jangan** jalankan bagian akun demo. Cukup migrasi `0001_init.sql` (kategori bawaan sudah ada di dalamnya).

## 9. Utilitas Format (`lib/format.ts`)

```ts
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

const TZ = 'Asia/Jakarta';

// 9000000 -> "Rp 9.000.000,-"
export const formatRupiah = (n: number) =>
  `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(n)},-`;

// ISO (UTC) -> "16/11/2026 14:30"
export const formatTanggal = (iso: string) =>
  formatInTimeZone(new Date(iso), TZ, 'dd/MM/yyyy HH:mm');

// "16/11/2026" + "14:30" -> ISO UTC untuk disimpan
export function parseTanggal(tgl: string, jam: string): string {
  const [d, m, y] = tgl.split('/');
  return fromZonedTime(`${y}-${m}-${d}T${jam}:00`, TZ).toISOString();
}

// Input mask: "9000000" -> "9.000.000"
export const maskRupiah = (v: string) =>
  v.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const unmaskRupiah = (v: string) => Number(v.replace(/\./g, '')) || 0;
```

## 10. Peta Halaman

| Rute | Isi | Akses |
| --- | --- | --- |
| `/login` | Form login | Publik |
| `/ringkasan` | Kartu saldo, dana darurat, tabungan, 10 transaksi terakhir | Login |
| `/transaksi?tab=pengeluaran` | Daftar + form tambah pengeluaran | Login |
| `/transaksi?tab=pemasukan` | Daftar + form tambah pemasukan | Login |
| `/analisis` | Health score, bar chart arus kas, pie distribusi pengeluaran | Login |
| `/sumber-dana` | CRUD Dompet dan Rekening/Bank | Login |

## 11. Kriteria Penerimaan (Acceptance Criteria)

1. Pengguna tanpa sesi tidak dapat membuka halaman selain `/login`.
2. Login dengan akun seed berhasil dan menampilkan data demo; pengguna lain tidak dapat melihat data akun demo (uji RLS).
3. Semua nominal tampil sebagai `Rp 9.000.000,-`; input nominal otomatis bertitik.
4. Transaksi baru menyimpan `occurred_at` sesuai input (WIB) dan `created_at` otomatis; daftar menampilkan `dd/mm/yyyy HH:mm`.
5. Menambah pengeluaran mengurangi saldo sumber dana terpilih, menambah pemasukan menaikkannya; mengubah atau menghapus transaksi menyesuaikan saldo.
6. Mengubah peruntukan sumber dana menjadi `emergency`/`savings` langsung mengubah angka Dana Darurat/Tabungan dan skor.
7. Bar chart menampilkan 12 bulan; pie chart menampilkan persentase yang berjumlah 100%.
8. Skor kesehatan sesuai rumus pada bagian 5.6 untuk data seed (dapat diuji dengan unit test `health-score.ts`).

## 12. Rencana Pengembangan

| Fase | Isi | Estimasi |
| --- | --- | --- |
| 1 | Setup Next.js, Supabase, migrasi, seed, login + middleware | 1 hari |
| 2 | Sumber dana + CRUD transaksi (pengeluaran & pemasukan) | 2-3 hari |
| 3 | Menu Ringkasan | 1 hari |
| 4 | Analisis: health score, bar chart, pie chart | 2 hari |
| 5 | Polesan UI, responsif, uji RLS dan unit test, deploy | 1-2 hari |

**Pengembangan lanjutan**: transfer antar rekening, budget per kategori, transaksi berulang, target dana darurat ideal 6x yang dapat dikonfigurasi, ekspor CSV, kategori kustom per pengguna (tabel sudah mendukung lewat `categories.user_id`).

## 13. Asumsi yang Perlu Dikonfirmasi

1. **Dana darurat dan tabungan** dihitung dari saldo sumber dana yang diberi *peruntukan* tersebut. Jika Anda lebih suka satu rekening berisi campuran lalu dialokasikan manual, tambahkan tabel `fund_allocations`.
2. **Pemasukan bulanan (P)** memakai rata-rata 3 bulan terakhir, bukan angka tetap.
3. Bobot skor (50 / 30 / 20) bersifat usulan dan mudah diubah di `lib/health-score.ts`.
4. Registrasi akun terbuka atau hanya untuk Anda sendiri (bisa dimatikan di Supabase Auth).
