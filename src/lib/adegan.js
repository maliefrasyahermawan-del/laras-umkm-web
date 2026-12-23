/**
 * Naskah video dan gerakannya. Satu adegan: judul, naskah yang dibacakan, dan aksi yang dimainkan di layar.
 * Aksi: [nama, sasaran, ...isi, teks awan]. Sasaran "css|Teks" berarti elemen css yang diawali teks itu.
 */
export const ADEGAN = [
  { judul: 'Masalahnya', naskah: 'Banyak pemilik UMKM ramai pembeli, tapi bingung uangnya ke mana. Catatannya tersebar di chat, buku tulis, dan ingatan. Begitu harga bahan naik, untungnya diam-diam habis. Karena itu kami membuat LARAS, Laporan Arus Kas dan Analisis Usaha.', aksi: [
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
  { judul: 'Beranda dan Dashboard', naskah: 'Beranda menunjukkan apa yang harus dikerjakan hari ini. Di Dashboard, omzet, laba bersih, posisi uang, stok, sampai dokumen usaha terlihat dalam satu halaman.', aksi: [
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
  { judul: 'Foto menjadi nota', naskah: 'Punya nota kertas? Foto saja. Tulisannya dibaca langsung di perangkat, lalu masuk ke nota untuk diperiksa sebelum disimpan.', aksi: [
    ['ke', 'jual/baru'],
    ['klik', '.kasir .segmented button|Foto nota', 'Pilih Foto nota.'],
    ['klik', 'button|Pakai foto contoh', 'Pakai foto nota contoh.'],
    ['klik', 'button|Baca foto ini', 'Tulisan di foto dibaca di perangkat ini.'],
    ['tunggu', '.scan .info, .scan .alert, .scan .form-error', 40000],
    ['tunjuk', '.nota', 'Isi foto pindah ke nota.', 1600],
  ] },
  { judul: 'Harga bahan naik', naskah: 'Sekarang yang paling sering terlewat. Harga ayam naik dari lima puluh ribu menjadi lima puluh delapan ribu. Saat belanja dicatat, LARAS menunjukkan semua produk yang ikut mahal, lengkap dengan saran harga jualnya. Tinggal centang dan simpan.', aksi: [
    ['menu', 'beli/baru', 'Catat pembelian.'],
    ['isi', '.buy-lines .field|Bahan', 'material:mat-ayam', 'Belanja daging ayam giling.'],
    ['ketik', '.buy-lines .field|Jumlah', '10', 'Sepuluh kilogram.'],
    ['ketik', '.buy-lines .field|Harga satuan', '58000', 'Harganya naik jadi Rp58.000.'],
    ['tunjuk', '.impact', 'Semua produk yang modalnya ikut naik.', 2600],
    ['klik', '.impact label.check', 'Centang harga jual yang disarankan.'],
    ['klik', 'form button[type=submit]', 'Belanja dan harga jual tersimpan sekaligus.'],
    ['tunjuk', '.effects', 'Stok bahan bertambah, kas berkurang.', 1200],
  ] },
  { judul: 'Harga dan margin', naskah: 'Di Harga dan margin, produk paling tipis untungnya ada di urutan teratas. Harga bisa digeser dulu untuk melihat hasilnya, sebelum benar-benar dipakai.', aksi: [
    ['menu', 'harga', 'Buka Harga dan margin.'],
    ['tunjuk', '.margins', 'Margin paling tipis ada di atas.', 1600],
    ['geser', '.sim', 45000, 'Coba naikkan harganya.'],
    ['tunjuk', '.pricing .figures', 'Margin dan untung langsung dihitung ulang.', 1400],
  ] },
  { judul: 'Stok dan kedaluwarsa', naskah: 'Persediaan mencatat batas simpan tiap barang. Yang hampir kedaluwarsa dikumpulkan di satu tab, supaya bisa dijual lebih dulu.', aksi: [
    ['menu', 'stok', 'Buka Persediaan.'],
    ['klik', 'main .segmented button|Kedaluwarsa', 'Cek yang hampir kedaluwarsa.'],
    ['tunjuk', 'main .table', 'Yang paling dekat batasnya ada di atas.', 1800],
  ] },
  { judul: 'Piutang dan pelanggan', naskah: 'Tagihan yang belum lunas terkumpul di satu tempat. Setiap pelanggan punya riwayat belanja, sisa tagihan, dan barang langganannya.', aksi: [
    ['menu', 'tagihan', 'Buka Utang dan piutang.'],
    ['tunjuk', 'main .panel', 'Siapa yang belum bayar, dan kapan jatuh temponya.', 1800],
    ['menu', 'pelanggan', 'Lihat pelanggannya.'],
    ['klik', '.table a.link', 'Buka satu pelanggan.'],
    ['tunjuk', 'main .figures', 'Total belanja sampai sisa tagihannya.', 1400],
  ] },
  { judul: 'Legalitas', naskah: 'Izin usaha juga dipantau. Setiap dokumen punya penjelasan, tempat mengurus, biaya, dan langkahnya.', aksi: [
    ['menu', 'legalitas', 'Buka Legalitas.'],
    ['tunjuk', '.maju', 'Berapa dokumen yang sudah beres.', 1200],
    ['klik', '.doc summary', 'Buka penjelasannya.'],
    ['tunjuk', '.doc-body', 'Bahasa sehari-hari, lengkap dengan langkahnya.', 1400],
  ] },
  { judul: 'Laporan siap cetak', naskah: 'Laporan laba rugi tersusun sendiri dari catatan harian, lengkap dengan artinya untuk usaha. Hasilnya bisa dicetak atau disimpan sebagai PDF, dengan tabel dan ringkasan.', aksi: [
    ['menu', 'laporan', 'Buka Laporan.'],
    ['tunjuk', '.statement.wide', 'Dari omzet sampai laba bersih.', 2000],
    ['tunjuk', '.report .stack .panel', 'Angkanya dijelaskan dengan kalimat.', 1500],
    ['kertas', '.page-head .primary', 'Cetak atau simpan PDF.'],
  ] },
  { judul: 'Tanya Laras', naskah: 'Masih bingung? Tanya Laras. Jawabannya dihitung dari catatan usaha sendiri, dan bisa disambungkan ke model AI pilihan pengguna.', aksi: [
    ['menu', 'chat', 'Buka Chat Laras AI.'],
    ['ketik', '.tulis-kotak', 'Laba bulan ini berapa?', 'Tanya dengan bahasa biasa.'],
    ['klik', '.tulis button[type=submit]', 'Kirim.'],
    ['tunjuk', '.pesan.laras', 'Dijawab dengan angka usahanya sendiri.', 1800],
  ] },
  { judul: 'Penutup', naskah: 'Satu kali mencatat, stok, kas, utang, harga, dan laporan ikut berubah. Pemilik usaha tahu uangnya di mana, dan apa yang harus dikerjakan besok. LARAS UMKM, sekali catat, untungnya langsung kelihatan.', aksi: [
    ['menu', 'beranda', 'Kembali ke Beranda.'],
    ['tunjuk', '.money-bar', 'Sekali catat, untungnya langsung kelihatan.', 3000],
  ] },
]

/** Lama membaca naskah dengan santai, sekitar 145 kata per menit, ditambah jeda napas. */
export const lamaBaca = (a) => Math.ceil(a.naskah.split(/\s+/).length / 2.4) + 1
