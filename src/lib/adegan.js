/**
 * Naskah video dan gerakannya. Satu adegan: judul, naskah yang dibacakan, dan aksi yang dimainkan di layar.
 * Aksi: [nama, sasaran, ...isi, teks awan]. Sasaran "css|Teks" berarti elemen css yang diawali teks itu.
 */
export const ADEGAN = [
  { judul: 'Masalahnya', naskah: 'Banyak UMKM ramai pembeli, tapi bingung uangnya ke mana. Begitu harga bahan naik, untungnya diam-diam habis. Karena itu kami membuat LARAS, Laporan Arus Kas dan Analisis Usaha.', aksi: [
    ['mulai'],
    ['tunjuk', '.welcome-demo .demo-card', 'Harga bahan naik. Untungnya masih sisa berapa?', 1800],
    ['geser', '.welcome-demo .demo-card', 62000, 'Ayam makin mahal, margin langsung turun.'],
  ] },
  { judul: 'Masuk ke usaha', naskah: 'Pengguna bisa membuat akun, atau langsung mencoba tiga jenis usaha. Kita masuk sebagai Dapur Tari, penjual makanan beku.', aksi: [
    ['mulai'],
    ['tunjuk', '.kartu-masuk', 'Punya akun? Datanya tersimpan aman di server.', 1500],
    ['klik', '.usaha button', 'Atau langsung coba dengan data contoh.'],
    ['tunjuk', '.money-bar', 'Kas, piutang, dan stok terlihat sejak halaman pertama.', 1200],
  ] },
  { judul: 'Beranda dan Dashboard', naskah: 'Beranda menunjukkan yang harus dikerjakan hari ini, termasuk barang yang hampir kedaluwarsa. Dashboard merangkum omzet, laba, posisi uang, sampai izin usaha.', aksi: [
    ['menu', 'beranda'],
    ['tunjuk', '.todo', 'Yang paling mendesak ada di atas.', 2400],
    ['menu', 'dashboard', 'Lanjut ke Dashboard.'],
    ['tunjuk', '.kotak', 'Omzet, laba, kas, dan yang perlu ditindak.', 2200],
    ['tunjuk', '.donat', 'Uang usaha sedang berada di mana.', 1600],
  ] },
  { judul: 'Chat menjadi nota', naskah: 'Pesanan masuk lewat WhatsApp. Tempel chatnya, tekan Baca pesanan, dan LARAS mengisi barang, nama pembeli, sampai uang mukanya. Begitu disimpan, stok berkurang, kas bertambah, dan sisanya otomatis menjadi piutang.', aksi: [
    ['menu', 'jual/baru', 'Catat penjualan.'],
    ['klik', '.kasir .segmented button|Tempel chat', 'Tempel chat dari WhatsApp.'],
    ['klik', 'button|Pakai contoh chat', 'Contoh pesanan dari pelanggan.'],
    ['klik', 'button|Baca pesanan', 'LARAS membaca barang, nama, dan DP.'],
    ['tunjuk', '.nota', 'Nota terisi sendiri. Tinggal diperiksa.', 2200],
    ['klik', 'button|Simpan nota', 'Simpan.'],
    ['tunjuk', '.effects', 'Satu nota, tiga buku ikut berubah.', 2000],
  ] },
  { judul: 'Harga bahan naik', naskah: 'Harga ayam naik dari lima puluh ribu menjadi lima puluh delapan ribu. Saat belanja dicatat, LARAS menunjukkan semua produk yang ikut mahal, lengkap dengan saran harga jualnya. Tinggal centang dan simpan.', aksi: [
    ['menu', 'beli/baru', 'Catat pembelian.'],
    ['isi', '.buy-lines .field|Bahan', 'material:mat-ayam', 'Belanja daging ayam giling.'],
    ['ketik', '.buy-lines .field|Jumlah', '10', 'Sepuluh kilogram.'],
    ['ketik', '.buy-lines .field|Harga satuan', '58000', 'Harganya naik jadi Rp58.000.'],
    ['tunjuk', '.impact', 'Semua produk yang modalnya ikut naik.', 2600],
    ['klik', '.impact label.check', 'Centang harga jual yang disarankan.'],
    ['klik', 'form button[type=submit]', 'Belanja dan harga jual tersimpan sekaligus.'],
    ['tunjuk', '.effects', 'Stok bahan bertambah, kas berkurang.', 1200],
  ] },
  { judul: 'Harga dan margin', naskah: 'Produk yang untungnya paling tipis ada di urutan teratas. Harganya bisa digeser dulu untuk melihat hasilnya.', aksi: [
    ['menu', 'harga', 'Buka Harga dan margin.'],
    ['tunjuk', '.margins', 'Margin paling tipis ada di atas.', 1600],
    ['geser', '.sim', 45000, 'Coba naikkan harganya.'],
    ['tunjuk', '.pricing .figures', 'Margin dan untung langsung dihitung ulang.', 1400],
  ] },
  { judul: 'Tagih lewat Telegram', tombol: 'Tekan F8 supaya Telegram ikut tampil di rekaman.', naskah: 'Tagihan yang belum lunas terkumpul di satu tempat. Tekan Ingatkan, dan pesannya langsung terkirim ke Telegram lewat bot milik usaha.', aksi: [
    ['menu', 'tagihan', 'Buka Utang dan piutang.'],
    ['tunjuk', 'main .panel', 'Siapa yang belum bayar, dan kapan jatuh temponya.', 1500],
    ['klik', 'main button|Ingatkan', 'Yang sudah lewat tempo ditagih dulu.'],
    ['tunjuk', 'dialog textarea', 'Pesannya sudah tersusun dari nota.', 1200],
    ['klik', 'dialog button|Kirim lewat Telegram', 'Kirim lewat bot Telegram.'],
    ['tunggu', '.terkirim, dialog .form-error', 25000],
    ['tunjuk', '.terkirim', 'Inilah pesan yang diterima.', 2200],
    ['klik', 'dialog .dialog-foot .primary', 'Selesai.'],
  ] },
  { judul: 'Foto bukti bayar', naskah: 'Pelanggan membayar, lalu mengirim bukti transfer. LARAS membaca jumlah dan tanggalnya langsung di perangkat. Setelah diperiksa, kas dan sisa tagihan ikut berubah. Nota kertas juga bisa difoto.', aksi: [
    ['ke', 'tagihan'],
    ['klik', 'main button|Terima bayar', 'Terima pembayarannya.'],
    ['klik', 'dialog button|Baca foto bukti bayar', 'Baca dari foto bukti transfer.'],
    ['klik', 'dialog button|Pakai foto contoh', 'Pakai foto bukti transfernya.'],
    ['klik', 'dialog button|Baca foto ini', 'Tulisannya dibaca di perangkat ini.'],
    ['tunggu', '.scan .info, .scan .alert, .scan .form-error', 40000],
    ['tunjuk', 'dialog .field|Jumlah', 'Jumlah dan tanggal terisi sendiri.', 1600],
    ['klik', 'dialog button[type=submit]', 'Simpan pembayarannya.'],
    ['tunjuk', 'main .panel', 'Sisa tagihannya langsung berkurang.', 1200],
  ] },
  { judul: 'Asisten pelanggan', naskah: 'Kalau pelanggan membalas, asisten Laras yang menjawab. Ia memeriksa stok, harga, dan tagihan, lalu menyiapkan pesanan. Notanya baru dibuat setelah pemilik setuju.', aksi: [
    ['menu', 'pelanggan', 'Buka Pelanggan.'],
    ['klik', '.segmented a|Percakapan', 'Lihat percakapannya.'],
    ['klik', '.inbox-daftar a|Warung Mbak Yuni', 'Tagihan tadi tercatat di sini.'],
    ['klik', '.contoh button:nth-of-type(1)', 'Pelanggan bertanya soal barang.'],
    ['tunggu', '.inbox-isi[aria-busy=false]', 60000],
    ['tunjuk', '.gelembung.agen', 'Asisten memeriksa stok dan harga, lalu membalas.', 1500],
    ['klik', '.contoh button:nth-of-type(2)', 'Pelanggan langsung memesan.'],
    ['tunggu', '.inbox-isi[aria-busy=false]', 60000],
    ['tunjuk', '.usulan', 'Pesanan disiapkan, tetapi belum mengubah apa pun.', 1200],
    ['klik', '.usulan button', 'Pemilik yang menyetujui.'],
    ['tunggu', '.usulan a', 8000],
    ['tunjuk', '.gelembung.agen:last-child', 'Nota dibuat. Stok dan piutang ikut berubah.', 1200],
  ] },
  { judul: 'Laporan siap cetak', tombol: 'Tekan F2 supaya LARAS tampil penuh lagi.', naskah: 'Laporan laba rugi tersusun sendiri dari catatan harian, lengkap dengan penjelasannya, dan siap dicetak atau disimpan sebagai PDF.', aksi: [
    ['menu', 'laporan', 'Buka Laporan.'],
    ['tunjuk', '.statement.wide', 'Dari omzet sampai laba bersih.', 2000],
    ['tunjuk', '.report .stack .panel', 'Angkanya dijelaskan dengan kalimat.', 1500],
    ['kertas', '.page-head .primary', 'Cetak atau simpan PDF.'],
  ] },
  { judul: 'Pilihan model AI', naskah: 'Model AI-nya bisa dipilih sendiri. Kami menyiapkan yang hemat dan bisa membaca gambar, seperti DeepSeek V4.1 Flash, GPT-6 Luna, atau MiniMax M3.1 Flash.', aksi: [
    ['menu', 'pengaturan', 'Buka Pengaturan.'],
    ['tunjuk', '.ai', 'Kunci tersimpan di browser pengguna.', 1400],
    ['isi', '.ai .field|Model', 'deepseek-v4.1-flash', 'DeepSeek V4.1 Flash, pilihan awal LARAS.'],
    ['isi', '.ai .field|Model', 'gpt-6-luna', 'Atau GPT-6 Luna.'],
    ['isi', '.ai .field|Model', 'minimax-m3.1-flash', 'Atau MiniMax M3.1 Flash.'],
    ['tunjuk', '.ai .field|Tingkat berpikir', 'Tingkat berpikir rendah supaya hemat.', 1200],
  ] },
  { judul: 'Tanya Laras', naskah: 'Masih bingung? Tanya Laras dengan bahasa sehari-hari. Jawabannya memakai catatan usaha sendiri. Tanpa AI pun, pertanyaan umum tetap dijawab.', aksi: [
    ['menu', 'chat', 'Buka Chat Laras AI.'],
    ['ketik', '.tulis-kotak', 'Apa yang perlu dikerjakan minggu ini?', 'Tanya dengan bahasa biasa.'],
    ['klik', '.tulis button[type=submit]', 'Kirim.'],
    ['tunggu', '.obrolan-isi[aria-busy=false] .pesan.laras, .obrolan .form-error', 60000],
    ['tunjuk', '.obrolan-isi .pesan.laras', 'Dijawab dengan angka usahanya sendiri.', 1800],
  ] },
  { judul: 'Penutup', naskah: 'Satu kali mencatat, stok, kas, utang, dan laporan ikut berubah. LARAS UMKM, sekali catat, untungnya langsung kelihatan.', aksi: [
    ['menu', 'beranda', 'Kembali ke Beranda.'],
    ['tunjuk', '.money-bar', 'Sekali catat, untungnya langsung kelihatan.', 3000],
  ] },
]

/** Lama membaca naskah dengan santai, sekitar 145 kata per menit, ditambah jeda napas. */
export const lamaBaca = (a) => Math.ceil(a.naskah.split(/\s+/).length / 2.4) + 1
