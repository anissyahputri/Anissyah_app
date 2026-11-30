# Aplikasi Keuangan Personal (Next.js + Supabase)

Aplikasi web pencatatan keuangan personal berdasarkan PRD. Stack: Next.js App Router + Supabase (Auth, Postgres, RLS), Tailwind CSS, Recharts, react-hook-form + zod.

## Struktur Folder (menurut PRD)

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
  format.ts                   # formatRupiah, formatTanggal, parseTanggal, maskRupiah
  health-score.ts
  actions/
    transactions.ts
    accounts.ts
middleware.ts
supabase/
  migrations/0001_init.sql
  seed.sql
```

## 1. Prasyarat

- Node.js >= 18 (disarankan 20+)
- npm / yarn / pnpm
- Akun Supabase (https://supabase.com)

## 2. Install & Jalankan Secara Lokal

```bash
# Masuk ke folder proyek
cd "C:\PENCATATAN KEUANGAN"

# Install dependensi
npm install

# Salin contoh env
copy .env.example .env.local

# Buka .env.local dan isi:
#   NEXT_PUBLIC_SUPABASE_URL=https://project-ref.supabase.co
#   NEXT_PUBLIC_SUPABASE_ANON_KEY=anon-key-anda

# Jalankan development server
npm run dev
```

Buka http://localhost:3000

## 3. Setup Supabase (langkah yang akan kamu lakukan)

1. Buat project baru di Supabase Dashboard.
2. Ambil `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari **Settings → API**, masukkan ke `.env.local`.
3. Di **SQL Editor**, jalankan isi file `supabase/migrations/0001_init.sql` (tabel, view, fungsi, RLS, kategori bawaan).
4. (Opsional development) Jalankan `supabase/seed.sql` untuk membuat akun demo:
   - Email: `demo@keuangan.test`
   - Password: `Demo12345!`
5. Di **Authentication → Settings**, pastikan email confirmation sesuai kebutuhan. Untuk pribadi, matikan pendaftaran publik jika diinginkan (PRD FR-AUTH-1).

> Catatan: fungsi DB `monthly_cassistant(0001_init.sql)` dan `expense_distribution` dipanggil lewat `supabase.rpc(...)` dari klien.

## 4. Build Produksi

```bash
npm run build
npm start
```

Deploy ke Vercel (hubungkan repo) dan atur Environment Variables di Vercel project settings.

## 5. Fitur & Menu Aplikasi

| Menu | Rute | Isi & Kegunaan |
|------|------|----------------|
| **Ringkasan Keuangan** | `/ringkasan` | Dashboard posisi saldo, filter periode (Bulan Ini, Bulan Lalu, 3 Bulan, Tahun Ini, Semua), arus kas bersih, rasio tabungan, progres Dana Darurat/Tabungan/Investasi, rincian per kategori, 10 transaksi terakhir, dan ekspor CSV |
| **Pemasukan** | `/pemasukan` | Pencatatan & pengelolaan khusus pemasukan, statistik pemasukan, pencarian & filter tahun/bulan/kategori/sumber dana, serta ekspor CSV |
| **Pengeluaran** | `/pengeluaran` | Pencatatan & pengelolaan khusus pengeluaran, info saldo sumber dana real-time saat input, filter lengkap, serta ekspor CSV |
| **Transfer Dana** | `/transfer` | Pindah saldo antar Dompet & Rekening (termasuk biaya admin opsional) tanpa mencampur laporan pemasukan/pengeluaran murni |
| **Anggaran Bulanan** | `/anggaran` | Batas *budget* pengeluaran per kategori tiap bulan dengan indikator pemakaian real-time |
| **Target Keuangan** | `/target-keuangan` | Perencanaan *Financial Goals* beserta kalkulasi rekomendasi tabungan bulanan |
| **Analisis & Grafik** | `/analisis` | *Financial Health Score* (gauge + 3 tahap), grafik arus kas 12 bulan, dan pie chart distribusi pengeluaran |
| **Sumber Dana** | `/sumber-dana` | CRUD dompet & rekening, peruntukan dana, toggle aktif/nonaktif |
| **Kategori** | `/kategori` | Kelola kategori kustom pemasukan & pengeluaran per pengguna |
| **Laporan & Ekspor** | `/laporan` | Rekapitulasi laba/rugi arus kas 12 bulan siap cetak PDF/print & unduh CSV |
| **Semua Transaksi** | `/transaksi` | Riwayat gabungan seluruh transaksi pemasukan, pengeluaran, dan transfer |
| **Pengaturan** | `/pengaturan` | Profil pengguna, mode tampilan Terang/Gelap, dan ubah kata sandi |

> **Migrasi Opsional (`0002_budgets_and_goals.sql`)**: Menu *Anggaran Bulanan* dan *Target Keuangan* langsung berfungsi otomatis menggunakan penyimpanan lokal, dan akan otomatis tersinkronisasi ke cloud Supabase apabila Anda menjalankan `supabase/migrations/0002_budgets_and_goals.sql` di SQL Editor.

Middleware mengunci semua halaman selain `/login` untuk pengguna belum login.

## 6. Variabel Lingkungan

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

## 7. Catatan Format Uang & Tanggal (menurut PRD)

- Nomor disimpan sebagai bilangan bulat (satuan rupiah, tanpa desimal).
- Tampilan: `Rp 9.000.000,-` (titik pemisah ribuan, akhiran `,-`).
- Tanggal tampilan: `dd/mm/yyyy HH:mm` (WIB / Asia/Jakarta), disimpan DB sebagai `timestamptz` (UTC).
- `occurred_at` = waktu transaksi (diisi pengguna), `created_at` = waktu pencatatan sistem (otomatis).

## 8. Health Score

Rumus ada di `lib/health-score.ts` sesuai PRD bagian 5.6:
- Dana darurat → min(3×P, 6×P), bobot 50
- Tabungan → 24×P (terkunci jika dana darurat < 3×P), bobot 30
- Arus kas → clamp(sisa/0.20, 0, 1), bobot 20

Label: 0–39 Perlu Perhatian, 40–69 Cukup Sehat, 70–89 Sehat, 90–100 Sangat Sehat.

## 9. Rencana Lanjutan (di luar cakupan v1.0)

Transfer antar rekening, multi-mata uang, budget bulanan, transaksi berulang, import mutasi bank, aplikasi mobile native.
