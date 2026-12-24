<p align="center">
  <img src="docs/gambar/sampul.png" alt="LARAS UMKM, Laporan Arus Kas dan Analisis Usaha. Dashboard di laptop dan beranda di ponsel." width="100%">
</p>

# LARAS UMKM

> AXIS 2026 | Frontend Development Competition | GALAKSI 2026

**Kategori:** A, Business & Enterprise Digitalization

**Tim:** RawrEnterprise

**Perguruan Tinggi:** Telkom University

**Status proyek:** Siap dinilai. [Buka website](https://laras-umkm.vercel.app) atau [tonton video demo](https://drive.google.com/file/d/1Mb8UGPdxkg1Id1lFJDfcAQfm9h_YeuxB/view?usp=sharing).

![React 19](https://img.shields.io/badge/React-19-1049c4)
![Vite 8](https://img.shields.io/badge/Vite-8-2f80ed)
![Node.js](https://img.shields.io/badge/Node.js-20.19%2B-0f9f8f)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-JSONB-0b3390)
![Tes](https://img.shields.io/badge/tes-26%20lolos-0f9f8f)

**Daftar isi**

1. [Ringkasan Proyek](#1-ringkasan-proyek)
2. [Kategori Studi Kasus](#2-kategori-studi-kasus)
3. [Fitur Utama](#3-fitur-utama)
4. [Teknologi dan Arsitektur](#4-teknologi-yang-digunakan)
5. [Alur Pengguna dan Cara Kerja](#5-alur-pengguna)
6. [Menjalankan Karya](#6-menjalankan-karya)
7. [Pengujian Fungsional](#7-pengujian-fungsional)
8. [Tautan Karya](#8-tautan-karya)
9. [Akun Demonstrasi](#9-akun-demonstrasi-untuk-juri)
10. [Tim Pengembang](#10-tim-pengembang)
11. [Lisensi dan Atribusi](#11-lisensi-dan-atribusi)

## 1. Ringkasan Proyek

LARAS UMKM adalah aplikasi web untuk usaha kecil yang menyatukan katalog produk, penjualan, pembelian, persediaan, kas, dan pelanggan. Pemilik cukup mencatat satu nota. Stok, kas, piutang, modal, dan laba ikut berubah.

**Masalahnya.** Banyak usaha kecil mencatat penjualan di satu tempat, stok di tempat lain, dan mengingat harga bahan di kepala. Saat harga bahan naik, pemilik terlambat tahu produk mana yang untungnya menipis.

**Jawaban LARAS.** Semua angka berasal dari satu riwayat. Ketika harga bahan berubah, LARAS menunjukkan produk mana yang marginnya turun dan berapa harga jual yang menjaga margin semula.

**Untuk siapa.** Pemilik usaha makanan dan minuman, pengrajin, serta toko barang jadi yang mengelola usahanya sendiri.

### Arti nama LARAS

| Huruf | Kepanjangan | Perannya di aplikasi |
| --- | --- | --- |
| **L** | **L**aporan | Laba rugi, insight, dan cetak PDF |
| **AR** | **Ar**us kas | Uang masuk, uang keluar, utang, dan piutang |
| **A** | **A**nalisis | Margin, titik impas, dan dampak kenaikan harga |
| **S** | u**S**aha | Produk, stok, pelanggan, dan legalitas |

Lengkapnya **Laporan Arus Kas dan Analisis Usaha**. Dalam bahasa Indonesia, laras juga berarti serasi. Itu tujuan aplikasinya, yaitu semua catatan saling cocok.

<details>
<summary><b>Daftar singkatan dan istilah lain</b></summary>

| Istilah | Arti |
| --- | --- |
| UMKM | Usaha Mikro, Kecil, dan Menengah |
| HPP | Harga Pokok Penjualan, di LARAS disebut modal barang terjual |
| Margin | Bagian dari harga jual yang menjadi untung setelah dikurangi modal |
| FEFO | First Expired First Out, barang yang paling cepat kedaluwarsa keluar lebih dulu |
| Titik impas | Omzet yang pas menutup semua biaya, tidak untung dan tidak rugi |
| Piutang | Uang yang masih ada di pembeli |
| OCR | Optical Character Recognition, membaca tulisan dari foto |
| NIB | Nomor Induk Berusaha |
| PPh final | Pajak Penghasilan yang dihitung dari omzet |
| QRIS | Quick Response Code Indonesian Standard |
| API key | Kunci akses ke layanan AI milik pengguna |
| JSONB | Format penyimpanan data JSON di PostgreSQL |

</details>

## 2. Kategori Studi Kasus

**Kategori terpilih:** A, Business & Enterprise Digitalization.

Kategori ini meminta digitalisasi proses bisnis, produk, transaksi, dan persediaan. Keempatnya ada di LARAS dan saling terhubung, bukan menu yang berdiri sendiri.

## 3. Fitur Utama

| No. | Fitur | Peran pengguna | Keterangan |
| --- | --- | --- | --- |
| 1 | Navigasi | Pemilik | Menu samping di desktop dan menu bawah di ponsel |
| 2 | Cari atau tanya Laras | Pemilik | Mencari menu dan data, serta menjawab pertanyaan singkat |
| 3 | Katalog produk | Pemilik | Modal dihitung dari resep bahan, upah, dan biaya lain |
| 4 | Penjualan | Pemilik, kasir | Pilih dari katalog, tempel chat, atau foto nota. Bisa lunas, sebagian, atau belum bayar |
| 5 | Pembelian | Pemilik | Menambah stok, memperbarui harga bahan, dan menampilkan dampaknya ke margin |
| 6 | Persediaan | Pemilik | Riwayat barang, produksi, hitung fisik, dan masa simpan |
| 7 | Kas, utang, dan piutang | Pemilik | Pelunasan bertahap, jatuh tempo, tagihan lewat bot Telegram, dan baca foto bukti transfer |
| 8 | Pelanggan | Pemilik, kasir | Tersambung ke nota, kas, dan piutang. Ada tempo bayar dan batas piutang |
| 9 | Harga dan margin | Pemilik | Rancang produk baru, simulasi harga jual, dan simulasi kenaikan harga bahan |
| 10 | Dashboard dan laporan | Pemilik | Grafik, laba rugi, insight, unduh CSV, dan cetak ke PDF |
| 11 | Chat Laras AI | Pemilik | Tanya jawab dari catatan sendiri. Tanpa API key berjalan dalam mode statis |
| 12 | Legalitas | Pemilik | Daftar periksa dokumen usaha beserta penjelasannya |
| 13 | Panduan otomatis | Semua | Menuntun langkah demi langkah di halaman aslinya |
| 14 | Asisten pelanggan | Pemilik | Membalas soal stok, harga, dan tagihan di Telegram, menyusun penawaran, dan menyiapkan pesanan yang menunggu persetujuan |
| 15 | Demo 3 menit | Semua | Satu tombol memutar 13 adegan di halaman asli dengan data contoh sementara, lengkap dengan jendela naskah |

Satu akun dipakai untuk satu usaha. Kolom peran menjelaskan siapa yang memakai fitur, dan LARAS belum membatasi akses per peran.

### Tampilan aplikasi

| Catat penjualan | Profil pelanggan |
| --- | --- |
| ![Halaman catat penjualan dengan pilihan produk dan nota](docs/gambar/jual.png) | ![Profil pelanggan dengan total belanja dan tagihan](docs/gambar/pelanggan.png) |
| **Harga dan margin** | **Barang kedaluwarsa** |
| ![Simulasi harga jual dan margin](docs/gambar/harga.png) | ![Daftar barang yang mendekati kedaluwarsa](docs/gambar/kedaluwarsa.png) |
| **Chat Laras AI, mode statis** | **Panduan otomatis** |
| ![Chat menjawab apa yang perlu dikerjakan minggu ini](docs/gambar/chat.png) | ![Panduan menyorot menu Penjualan dengan gelembung awan](docs/gambar/panduan.png) |
| **Laporan** | **Legalitas** |
| ![Laporan laba rugi](docs/gambar/laporan.png) | ![Daftar periksa dokumen usaha](docs/gambar/legalitas.png) |

<p align="center">
  <img src="docs/gambar/hp-beranda.png" alt="Beranda di ponsel" width="30%">
  <img src="docs/gambar/hp-dashboard.png" alt="Dashboard di ponsel" width="30%">
  <img src="docs/gambar/hp-chat.png" alt="Chat Laras AI di ponsel" width="30%">
</p>

## 4. Teknologi yang Digunakan

| Bagian | Teknologi |
| --- | --- |
| Frontend | React 19, Vite 8, CSS biasa, font Poppins, ikon Phosphor |
| Backend | Node.js tanpa framework, pustaka `pg` |
| Basis data | PostgreSQL untuk akun, localStorage untuk mode uji coba |
| Baca foto | Tesseract.js di browser, atau model AI dengan API key pengguna |
| Pesan pelanggan | Telegram Bot API dengan bot milik pengguna dari browser, atau bot bawaan lewat server |
| Sumber data | Data simulasi tiga usaha contoh yang dibuat sendiri |
| Hosting | Vercel, https://laras-umkm.vercel.app |

### Arsitektur

![Browser menjalankan halaman React dan aturan bisnis. Server LARAS mengurus akun, buku usaha, dan penerus AI. PostgreSQL menyimpan akun, dan penyedia AI bersifat opsional.](docs/gambar/arsitektur.png)

1. **Aturan bisnis terpisah dari tampilan.** Semua hitungan ada di `src/lib/laras.js` tanpa kode React, sehingga bisa diuji langsung.
2. **Stok dan saldo tidak pernah disimpan sebagai angka jadi.** Keduanya dijumlahkan dari riwayat barang dan riwayat uang.
3. **Uji coba berjalan tanpa database.** Data hanya ada di browser. Akun memakai server dan PostgreSQL.
4. **AI bersifat tambahan.** Semua fitur inti berjalan tanpa AI.

### Struktur folder

```text
laras-umkm-web
├── api/                  Pintu masuk server saat dipasang di Vercel
├── docs/                 Dokumen panitia dan sumber gambar README
│   ├── gambar/           Tangkapan layar dan diagram
│   └── visual.html       Kode yang menggambar sampul dan semua diagram
├── public/               Ikon situs
├── server/
│   ├── app.js            Akun, penyimpanan, dan penerus AI
│   ├── schema.sql        Tabel PostgreSQL
│   └── setup.js          Membuat tabel
├── src/
│   ├── lib/              Aturan bisnis dan data, tanpa tampilan
│   │   ├── laras.js      Stok, kas, modal, margin, laba, dan validasi
│   │   ├── chat.js       Pembaca chat pesanan
│   │   ├── scan.js       Pembaca foto dan sambungan AI
│   │   ├── agen.js       Asisten yang membalas pelanggan
│   │   ├── telegram.js   Sambungan bot Telegram
│   │   ├── jawab.js      Mode statis dan ringkasan usaha untuk AI
│   │   └── demo.js       Data usaha contoh
│   ├── pages/            Satu berkas untuk satu kelompok halaman
│   ├── App.jsx           Navigasi dan pembagian halaman
│   ├── store.jsx         Penyimpanan data di sisi browser
│   ├── ui.jsx            Komponen bersama
│   └── app.css           Warna, jarak, dan gaya
├── test/                 Tes aturan bisnis dan server
├── .env.example          Contoh pengaturan
└── vite.config.js        Menjalankan web dan server bersama
```

### Tabel database

![Tabel users terhubung ke banyak sessions dan satu books.](docs/gambar/tabel.png)

## 5. Alur Pengguna

### Coba dalam lima menit

1. Di halaman masuk, pilih **Makanan dan minuman** pada bagian uji coba. Tidak perlu akun.
2. Tekan **Catat penjualan**, pilih **Tempel chat** atau **Foto nota**, lalu pakai contoh yang tersedia. Periksa hasilnya dan simpan.
3. Lihat bagian **Yang ikut berubah** pada nota. Stok, kas, dan piutang sudah menyesuaikan.
4. Buka **Pelanggan**, klik Warung Mbak Yuni, lalu coba **Terima bayar**.
5. Buka **Chat Laras AI** dan tanyakan "Apa yang perlu dikerjakan minggu ini?".
6. Buka **Laporan**, lalu cetak ke PDF.

Untuk mengulang, buka Pengaturan dan pilih usaha contoh pada bagian Mulai ulang.

### Yang terjadi saat nota disimpan

![Nota dari katalog, chat, atau foto diperiksa lalu mengubah persediaan, kas, piutang, pelanggan, dan laba.](docs/gambar/alur.png)

### Saat harga bahan naik

![Harga bahan dibandingkan, modal dan margin dihitung ulang, lalu pemilik memilih produk yang harganya disesuaikan.](docs/gambar/harga-naik.png)

### Rumus yang dipakai

| Angka | Cara menghitung |
| --- | --- |
| Modal produk | (Harga bahan x takaran), dijumlahkan, lalu ditambah upah dan biaya lain |
| Margin | (Harga jual - modal) / harga jual |
| Stok | Jumlah semua barang masuk dan keluar di riwayat |
| Laba | Omzet - modal barang terjual + pendapatan lain - biaya, disesuaikan dengan selisih hitung fisik dan barang kedaluwarsa |
| Titik impas | Biaya tetap / bagian omzet yang tersisa setelah modal dan biaya variabel |

### Dua perangkat tidak saling menimpa

![Laptop menyimpan versi 5. Ponsel yang masih memakai versi 4 ditolak lalu memuat versi terbaru.](docs/gambar/dua-perangkat.png)

### Cara Chat Laras AI menjawab

![Tanpa model, kode menjawab dari catatan. Dengan model, ringkasan usaha dijelaskan oleh AI.](docs/gambar/cara-chat.png)

Angka dihitung oleh kode, bukan oleh model, supaya AI tinggal menjelaskan. Pertanyaan soal strategi membutuhkan model AI. Model dan tingkat berpikir dipilih langsung di chat.

### Cara asisten pelanggan bekerja

1. Pasang bot dari BotFather di **Pengaturan**, lalu kirim tautan berkode ke pelanggan. Pelanggan menekan Start satu kali.
2. Pesan pelanggan dibaca selama halaman **Percakapan** terbuka. Asisten memeriksa stok, harga, dan tagihan pelanggan itu, lalu membalas.
3. Untuk pelanggan yang sudah tersambung, balasan otomatis mati sampai pemilik menyalakannya.
4. Pesanan hanya berupa usulan. Nota, stok, dan piutang baru berubah setelah pemilik menekan **Setujui dan buat nota**. Harganya diambil dari katalog, bukan dari jawaban AI.
5. Tanpa model AI, atau saat AI gagal menjawab, balasan disusun dengan aturan kata kunci.

Tanpa bot pun asisten bisa dicoba lewat tombol **Coba sebagai pelanggan**.

### Keamanan

1. Kata sandi disimpan sebagai hash scrypt dengan salt acak. Akun terkunci 10 menit setelah 5 kali salah.
2. Sesi memakai cookie HttpOnly, dan yang tersimpan di database hanya hash tokennya.
3. API key disimpan di browser pengguna. Server meneruskannya ke penyedia tanpa menyimpan, dan kunci tidak ikut di cadangan.
4. Saat memakai model AI, ringkasan usaha termasuk nama pelanggan dikirim ke penyedia yang dipilih. Halaman chat memberi tahu hal ini.
5. Asisten pelanggan hanya mengirim percakapan, tagihan pelanggan itu, dan katalog ke penyedia AI. Modal, kas, dan data pelanggan lain tidak ikut.
6. Token bot Telegram disimpan di browser pengguna, tidak melewati server LARAS, dan tidak ikut di cadangan.
7. Server juga bisa menyediakan AI dan bot bawaan. Kuncinya hanya ada di variabel lingkungan server, tidak pernah dikirim ke browser atau masuk ke kode.
8. AI bawaan dibatasi 100 permintaan per pengunjung dan 500 untuk semua orang setiap hari. Bot bawaan hanya bisa mengirim ke chat yang dihubungkan lewat kode acak.

## 6. Menjalankan Karya

Perlu [Node.js](https://nodejs.org) 20.19 ke atas, atau 22.12 ke atas.

```bash
npm install
npm run dev
```

Buka http://localhost:5173 atau alamat lain yang tampil di terminal. Mode uji coba langsung bisa dipakai.

**Agar akun aktif**, siapkan PostgreSQL, salin `.env.example` menjadi `.env`, isi `DATABASE_URL`, lalu buat tabelnya.

```bash
npm run db
```

**Agar AI dan bot aktif untuk semua pengunjung**, isi variabel berikut di `.env`, atau di Environment Variables milik Vercel saat online.

| Variabel | Isi |
| --- | --- |
| `LARAS_AI_KEY` | API key dari penyedia AI. Pakai kunci yang batas biayanya sudah diatur |
| `LARAS_AI_PROVIDER` | `opendesign` (bawaan), `opencode`, atau `commandcode` |
| `LARAS_AI_MODEL` | Opsional. Daftar model dipisah koma. Bila kosong, semua model hemat di Pengaturan ditawarkan kecuali GPT-6 Luna |
| `LARAS_AI_HARIAN` | Batas permintaan AI per hari untuk semua orang, bawaannya 500 |
| `LARAS_BOT_TOKEN` | Token bot Telegram dari BotFather |

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan web dan server di komputer |
| `npm test` | Menjalankan semua tes. Tes server dilewati bila `.env` belum ada |
| `npm run build` | Membuat versi siap pasang di folder `dist` |
| `npm run preview` | Mencoba hasil build |

Akun dan model AI membutuhkan server Node, jadi keduanya tidak berjalan di hosting statis.

## 7. Pengujian Fungsional

Diuji pada 23 dan 24 Desember 2026 di browser berbasis Chromium.

| Skenario | Hasil yang diharapkan | Hasil aktual | Status |
| --- | --- | --- | --- |
| Buka semua menu dengan catatan kosong | Halaman tampil tanpa galat | Sesuai | Lulus |
| Daftar, keluar, sandi salah, masuk lagi | Data tetap ada | Sesuai, sandi salah ditolak dengan pesan | Lulus |
| Baca foto contoh nota | Barang dan harga sesuai foto | Tiga barang dan totalnya cocok | Lulus |
| Nota melewati batas piutang | Peringatan sebelum disimpan | Sesuai | Lulus |
| Nota dengan nama saja | Daftar pelanggan tidak bertambah | Sesuai | Lulus |
| Buang barang kedaluwarsa dan catat produksi | Stok berubah | Sesuai | Lulus |
| Dua perangkat menyimpan bersamaan | Perangkat kedua diberi peringatan | Sesuai | Lulus |
| Navigasi papan ketik | Fokus dapat diikuti | Sesuai pada navigasi, pencarian, dan dialog | Lulus |
| Tampilan mobile | Antarmuka responsif | Tidak ada halaman yang meluap pada lebar 320 dan 390 | Lulus |
| Chat dengan model AI | Jawaban muncul bertahap | Lima model di website online menjawab pertanyaan usaha | Lulus |
| Pesan lewat bot Telegram | Pesan sampai ke penerima | Pesan dari bot asli diterima di Telegram | Lulus |
| `npm test` | Semua lolos | 31 dari 31 | Lulus |

### Batasan

1. Data uji coba hanya ada di browser yang dipakai.
2. Tesseract.js butuh internet saat pertama dipakai dan cocok untuk nota cetak. Hasil baca tetap perlu diperiksa.
3. Jawaban AI bisa keliru.
4. Asisten pelanggan bekerja selama halaman Percakapan terbuka di satu tab, belum aktif 24 jam.
5. Simulasi pajak adalah perkiraan, bukan tagihan resmi.

## 8. Tautan Karya

- **Website yang sudah di-deploy:** https://laras-umkm.vercel.app
- **Repository source code:** https://github.com/maliefrasyahermawan-del/laras-umkm-web
- **Video demo (maksimal 3 menit):** https://drive.google.com/file/d/1Mb8UGPdxkg1Id1lFJDfcAQfm9h_YeuxB/view?usp=sharing
- **Dokumen ringkasan PDF (3 sampai 5 halaman):** `AXIS2026_LARAS_Ringkasan.pdf`, dikirim lewat formulir pengumpulan resmi

## 9. Akun Demonstrasi untuk Juri

Tidak perlu akun. Pilih salah satu dari tiga usaha contoh di halaman masuk. Usaha, pelanggan, dan supplier di dalamnya adalah data rekaan.

## 10. Tim Pengembang

Tim **RawrEnterprise**, Telkom University.

| Nama | Program studi |
| --- | --- |
| Muhammad Alif Rasya Hermawan | S1 Teknik Telekomunikasi |
| Nisa Fitriani Novianti | S1 Teknik Telekomunikasi |

## 11. Lisensi dan Atribusi

| Komponen | Lisensi |
| --- | --- |
| React, Vite, Phosphor Icons, pg | MIT |
| Tesseract.js | Apache License 2.0 |
| Poppins | SIL Open Font License 1.1 |

Logo, ikon chat, dan diagram dibuat khusus untuk karya ini. Versi web ini ditulis ulang dari aplikasi mobile LARAS UMKM. Kode dan dokumentasi dikerjakan dengan bantuan Claude Code.

---

**AXIS 2026**
*Where Innovation Meets Web Technology.*
