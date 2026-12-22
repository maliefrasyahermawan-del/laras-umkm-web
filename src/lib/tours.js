/** Langkah panduan otomatis. sel: elemen yang ditunjuk. Menu yang tersembunyi di ponsel diganti tombol Menu. */
const menu = (id) => `a[href="#/${id}"]`
export const TOURS = {
  harian: { judul: 'Catat harian', isi: 'Penjualan, pembelian, kas, dan utang piutang', langkah: [
    ['beranda', menu('jual'), 'Mulai dari Penjualan. Semua barang yang laku tercatat di sini.'],
    ['jual/baru', '.kasir .segmented', 'Isi nota dengan memilih barang, menempel chat, atau memotret catatan.'],
    ['jual/baru', '.nota', 'Periksa notanya, lalu simpan. Stok dan kas langsung ikut berubah.'],
    ['jual', menu('beli'), 'Habis jualan, saatnya belanja lagi. Catat di Pembelian.'],
    ['beli', '.page-head .primary', 'Belanja menambah stok. Kalau harganya naik, produk yang terdampak langsung terlihat.'],
    ['beli', menu('kas'), 'Uang yang benar-benar ada bisa dicek di Kas.'],
    ['kas', '.page-head .primary', 'Biaya seperti sewa dan gaji dicatat dari sini.'],
    ['kas', menu('tagihan'), 'Yang belum lunas berkumpul di Utang dan piutang.'],
    ['tagihan', 'main .panel', 'Yang paling dekat jatuh tempo ada di atas. Itu saja, hari pertamamu beres.'],
  ] },
  barang: { judul: 'Kelola barang', isi: 'Katalog, stok, kedaluwarsa, dan supplier', langkah: [
    ['beranda', menu('produk'), 'Semua yang kamu jual didaftarkan di Katalog produk.'],
    ['produk', '.page-head .primary', 'Tambah produk di sini. Modalnya dihitung dari bahan yang dipakai.'],
    ['produk', menu('stok'), 'Persediaan menunjukkan sisa barang di rak.'],
    ['stok', 'main .segmented', 'Barang jadi, bahan baku, yang hampir kedaluwarsa, dan riwayatnya ada di tab ini.'],
    ['stok', menu('supplier'), 'Tempat belanja dan harga bahan disimpan di Supplier dan bahan.'],
    ['supplier', 'main .panel', 'Ubah satu harga bahan, modal semua produk yang memakainya ikut dihitung.'],
  ] },
  keputusan: { judul: 'Kelola keputusan', isi: 'Harga jual, margin, dan laporan', langkah: [
    ['beranda', menu('harga'), 'Ragu harga jualmu sudah pas? Buka Harga dan margin.'],
    ['harga', '.margins', 'Produk dengan margin paling tipis ada di urutan teratas.'],
    ['harga', '.sim', 'Geser harganya untuk melihat untung sebelum benar-benar diubah.'],
    ['harga', menu('laporan'), 'Hasil usahamu dirangkum di Laporan.'],
    ['laporan', '.range', 'Pilih periodenya dulu.'],
    ['laporan', '.page-head .primary', 'Lalu cetak atau simpan PDF, lengkap dengan tabel dan ringkasannya.'],
  ] },
  administrasi: { judul: 'Kelola administrasi', isi: 'Pelanggan, legalitas, dan pengaturan', langkah: [
    ['beranda', menu('pelanggan'), 'Pelanggan tersambung dengan nota, kas, dan piutang.'],
    ['pelanggan', '.table a', 'Klik namanya untuk melihat riwayat, tagihan, dan barang yang sering dibeli.'],
    ['pelanggan', menu('legalitas'), 'Izin dan dokumen usaha dipantau di Legalitas.'],
    ['legalitas', '.doc', 'Centang yang sudah beres. Belum paham dokumennya? Buka penjelasan di bawahnya.'],
    ['legalitas', menu('pengaturan'), 'Profil usaha, cadangan data, dan kunci AI ada di Pengaturan.'],
    ['pengaturan', 'main .panel', 'Lengkapi profilmu. Nama usaha akan tampil di nota dan laporan.'],
  ] },
}
