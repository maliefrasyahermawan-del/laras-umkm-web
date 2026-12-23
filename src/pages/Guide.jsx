import { CheckCircle, Circle, PlayCircle } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Page, Panel } from '../ui.jsx'
import { PutarDemo } from '../Demo.jsx'

const ISTILAH = [
  ['Omzet', 'Total penjualan sebelum dikurangi apa pun.'],
  ['Modal produk', 'Biaya membuat atau membeli satu produk: bahan, upah, dan biaya lain.'],
  ['Margin', 'Bagian harga jual yang tersisa setelah modal. Jual Rp100.000 dengan modal Rp60.000 berarti margin 40%.'],
  ['Laba kotor', 'Omzet dikurangi modal barang yang sudah laku.'],
  ['Laba bersih', 'Laba kotor dikurangi biaya usaha seperti sewa, gaji tetap, dan iklan.'],
  ['Kas', 'Uang yang benar-benar ada. Laba bisa besar sementara kas kecil bila uangnya masih jadi stok atau piutang.'],
  ['Piutang dan utang', 'Piutang adalah uangmu yang masih di pembeli. Utang adalah belanja yang belum kamu bayar.'],
  ['Titik impas', 'Omzet minimal sebulan agar semua biaya tertutup.'],
  ['Kedaluwarsa', 'Barang yang batas simpannya paling dekat dijual lebih dulu. Yang sudah lewat tidak bisa dijual dan perlu dibuang dari stok.'],
  ['Hitung fisik', 'Mencocokkan stok di catatan dengan barang di rak. Selisihnya dicatat sebagai penyesuaian.'],
]

export default function Guide({ onMulai }) {
  const { db, user } = useStore()
  const steps = [
    ['Tambah supplier dan bahan', 'Isi harga per satuan, misalnya tepung per kg. Lewati bila kamu hanya menjual barang jadi.', '#/supplier', db.materials.length > 0],
    ['Tambah produk ke katalog', 'Susun resepnya, LARAS menghitung modalnya. Isi juga stok yang ada sekarang.', '#/produk/baru', db.products.length > 0],
    ['Catat saldo kas awal', 'Pilih uang masuk, kategori Modal pemilik.', '#/kas', db.payments.length > 0],
    ['Catat penjualan pertama', 'Pilih produk, tempel chat, atau foto catatannya. Stok dan kas berubah sendiri.', '#/jual/baru', db.sales.length > 0],
    ['Catat belanja saat harga bahan berubah', 'LARAS langsung menunjukkan produk mana yang marginnya turun.', '#/beli/baru', db.purchases.length > 0],
  ]
  return (
    <Page title="Panduan" desc="Ikuti langkahnya sendiri, atau biarkan LARAS yang menunjukkan." actions={<><PutarDemo kind="second" /><Btn kind="primary" onClick={onMulai}><PlayCircle size={20} aria-hidden="true" />Mulai panduan otomatis</Btn></>}>
      <Panel title="Langkah awal" note={`${steps.filter((s) => s[3]).length} dari ${steps.length} sudah dilakukan.`}>
        <ol className="steps">
          {steps.map(([t, d, href, done]) => (
            <li key={t}><a href={href}>{done ? <CheckCircle size={26} weight="fill" aria-hidden="true" /> : <Circle size={26} aria-hidden="true" />}<span><b>{t}</b>{done && <span className="sr-only"> (sudah)</span>}<small>{d}</small></span></a></li>
          ))}
        </ol>
      </Panel>
      <Panel title="Arti istilah"><dl className="terms">{ISTILAH.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></Panel>
      <Panel title="Data dan privasi"><p className="prose">{user ? 'Catatanmu tersimpan di server LARAS dan hanya bisa dibuka dengan akunmu.' : 'Dalam mode uji coba, catatan hanya tersimpan di browser ini dan tidak dikirim ke server.'} LARAS tidak memproses pembayaran. Pilihan Tunai, Transfer, atau QRIS hanya keterangan. Foto nota hanya dikirim ke penyedia AI bila kamu memasang API key sendiri. Unduh cadangan berkala di <a className="link" href="#/pengaturan">Pengaturan</a>.</p></Panel>
    </Page>
  )
}
