-- Seed database untuk aplikasi keuangan personal
-- Jalankan melalui: supabase db reset (atau manual di SQL Editor Supabase)
-- Catatan: bagian akun demo HANYA untuk development, jangan jalankan di produksi.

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
