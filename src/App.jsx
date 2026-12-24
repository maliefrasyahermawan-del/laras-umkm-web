import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
  House, Receipt, ShoppingCartSimple, Wallet, Package, Stack, Truck, Percent, ChartBar, HandCoins, UsersThree,
  Certificate, GearSix, ChartDonut, BookOpenText, MagnifyingGlass, List, Plus, CaretLeft, CaretRight,
} from '@phosphor-icons/react'
import { useStore } from './store.jsx'
import { Btn, BotIkon, Dialog, Logo, download } from './ui.jsx'
import { Naskah } from './Demo.jsx'
import { ModePanduan, PilihPanduan, Tour } from './Tour.jsx'
import Welcome from './pages/Welcome.jsx'
import Home from './pages/Home.jsx'
import { SaleDetail, SaleNew, Sales } from './pages/Sales.jsx'
import { PurchaseDetail, PurchaseNew, Purchases } from './pages/Purchases.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Cash from './pages/Cash.jsx'
import { ProductEdit, Products } from './pages/Products.jsx'
import Stock from './pages/Stock.jsx'
import Suppliers from './pages/Suppliers.jsx'
import Pricing from './pages/Pricing.jsx'
import Reports from './pages/Reports.jsx'
import Bills from './pages/Bills.jsx'
import { CustomerDetail, Customers } from './pages/Customers.jsx'
import Percakapan from './pages/Percakapan.jsx'
import Legal from './pages/Legal.jsx'
import Settings from './pages/Settings.jsx'
import Guide from './pages/Guide.jsx'
import Chat from './pages/Chat.jsx'
import Finder from './pages/Finder.jsx'

export const NAV = [
  ['', [['beranda', 'Beranda', House, 'ringkasan kas laba'], ['dashboard', 'Dashboard', ChartDonut, 'grafik diagram kondisi usaha'], ['chat', 'Chat Laras AI', BotIkon, 'tanya asisten chatbot strategi model']]],
  ['Catat harian', [
    ['jual', 'Penjualan', Receipt, 'kasir nota struk omzet tempel chat whatsapp'],
    ['beli', 'Pembelian', ShoppingCartSimple, 'belanja bahan kulakan'],
    ['kas', 'Kas', Wallet, 'arus kas cashflow pengeluaran biaya titik impas dana cadangan'],
    ['tagihan', 'Utang dan piutang', HandCoins, 'jatuh tempo kasbon tagih bayar'],
  ]],
  ['Barang', [
    ['produk', 'Katalog produk', Package, 'resep harga modal sku'],
    ['stok', 'Persediaan', Stack, 'stok gudang opname produksi hitung fisik kartu stok kedaluwarsa expired'],
    ['supplier', 'Supplier dan bahan', Truck, 'pemasok harga bahan baku'],
  ]],
  ['Keputusan', [
    ['harga', 'Harga dan margin', Percent, 'simulasi harga jual untung rugi rancang produk baru'],
    ['laporan', 'Laporan', ChartBar, 'laba rugi pajak pph cetak pdf csv'],
  ]],
  ['Administrasi', [
    ['pelanggan', 'Pelanggan', UsersThree, 'pembeli kontak percakapan telegram asisten balas tawarkan'],
    ['legalitas', 'Legalitas', Certificate, 'nib halal merek izin npwp'],
    ['panduan', 'Panduan', BookOpenText, 'bantuan istilah cara pakai panduan otomatis'],
    ['pengaturan', 'Pengaturan', GearSix, 'profil usaha cadangan backup hapus data api key ai bot telegram keluar akun'],
  ]],
]
const MOBILE = ['beranda', 'jual', 'stok', 'harga']
const flat = NAV.flatMap(([, items]) => items)

const PAGES = {
  beranda: Home, dashboard: Dashboard, chat: Chat, kas: Cash, tagihan: Bills, stok: Stock, supplier: Suppliers, harga: Pricing,
  laporan: Reports, legalitas: Legal, pengaturan: Settings,
}
function route([page, arg, sub]) {
  if (page === 'jual') return !arg ? <Sales /> : arg === 'baru' ? <SaleNew pelanggan={sub} /> : <SaleDetail id={arg} />
  if (page === 'beli') return !arg ? <Purchases /> : arg === 'baru' ? <PurchaseNew /> : <PurchaseDetail id={arg} />
  if (page === 'pelanggan') return arg === 'chat' ? <Percakapan id={sub} /> : arg ? <CustomerDetail id={arg} /> : <Customers />
  if (page === 'produk') return !arg ? <Products /> : <ProductEdit id={arg} />
  const P = PAGES[page]
  return P ? <P arg={arg} /> : (
    <div className="empty"><h1>Halaman tidak ditemukan</h1><p>Alamat ini tidak ada di LARAS.</p><Btn kind="primary" href="#/beranda">Buka Beranda</Btn></div>
  )
}

const useHash = () => useSyncExternalStore(
  (cb) => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb) },
  () => location.hash,
)

function NavList({ current, onPick }) {
  return NAV.map(([group, items]) => (
    <div className="nav-group" key={group || 'utama'}>
      {group && <p>{group}</p>}
      <ul>
        {items.map(([id, label, Icon]) => (
          <li key={id}><a href={`#/${id}`} aria-current={current === id ? 'page' : undefined} onClick={onPick}><Icon size={20} weight={current === id ? 'fill' : 'regular'} aria-hidden="true" />{label}</a></li>
        ))}
      </ul>
    </div>
  ))
}

const SIDEBAR = 'laras_sidebar'
const gerak = () => !matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tombol penutup sidebar. Saat disorot, bloknya menyapu tanda LARAS dan mengetik tulisannya. Saat ditekan, blok turun menutup sidebar lalu keduanya pergi. */
function TutupMenu({ onClose, sibuk }) {
  return (
    <button type="button" className="tutup" aria-label="Tutup menu samping" disabled={sibuk} onClick={onClose}>
      <span className="blok" aria-hidden="true"><span className="ketik">{[...'Tutup menu'].map((h, i) => <i key={i} style={{ '--i': i }}>{h === ' ' ? '\u00a0' : h}</i>)}</span></span>
      <CaretLeft size={18} weight="bold" aria-hidden="true" />
    </button>
  )
}

const SIMPAN = {
  gagal: ['Perubahan terakhir belum sampai ke server. LARAS mencobanya lagi otomatis, jangan tutup halaman ini.'],
  bentrok: ['Data ini baru diubah dari perangkat atau tab lain. Muat versi terbaru, lalu ulangi catatan terakhirmu.', 'Muat versi terbaru'],
  habis: ['Sesi masukmu berakhir. Unduh cadangan bila ada catatan yang baru dibuat, lalu masuk lagi.', 'Masuk lagi'],
}

export default function App() {
  const { db, broken, run, akun, user, sync, muatUlang } = useStore()
  const [tutup, setTutup] = useState(() => localStorage.getItem(SIDEBAR) === 'tutup')
  const [menutup, setMenutup] = useState(false)
  const [pilih, setPilih] = useState(false)
  const [tour, setTour] = useState(null)
  const buka = useRef(null)
  const aturSidebar = (v) => { setTutup(v); setMenutup(false); localStorage.setItem(SIDEBAR, v ? 'tutup' : 'buka') }
  const tutupSidebar = () => {
    setMenutup(true)
    setTimeout(() => { aturSidebar(true); requestAnimationFrame(() => buka.current?.focus()) }, gerak() ? 420 : 0)
  }
  const mulai = (k) => { setPilih(false); aturSidebar(false); setTour({ k, n: 0 }) }
  const hash = useHash()
  const [menu, setMenu] = useState(false)
  const [find, setFind] = useState(false)
  const path = hash.replace(/^#\/?/, '')
  const parts = path ? path.split('/').map(decodeURIComponent) : ['beranda']

  useEffect(() => { scrollTo(0, 0) }, [path])
  useEffect(() => {
    const key = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, dialog')) return
      e.preventDefault()
      setFind(true)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  if (parts[0] === 'naskah') return <Naskah />
  if (broken) return (
    <main className="empty full">
      <h1>Data tersimpan tidak bisa dibaca</h1>
      <p>Data di browser ini rusak atau berasal dari versi lain. Unduh dulu salinannya sebelum memulai ulang.</p>
      <div className="actions">
        <Btn kind="primary" onClick={() => download('laras-data-rusak.json', broken, 'application/json')}>Unduh salinan data</Btn>
        <Btn onClick={() => confirm('Data yang rusak akan dihapus dari browser ini. Lanjutkan?') && run(() => null)}>Mulai ulang</Btn>
      </div>
    </main>
  )
  if (akun === null) return <main className="empty full" aria-busy="true"><Logo size={56} /><p>Membuka LARAS</p></main>
  if (!db) return <Welcome mode={parts[0]} />

  return (
    <div className={`shell ${tutup ? 'tanpa-sisi' : ''} ${menutup ? 'menutup' : ''}`}>
      <a className="skip" href="#isi" onClick={(e) => { e.preventDefault(); document.querySelector('h1')?.focus() }}>Langsung ke isi</a>
      <aside className="side">
        <div className="side-head">
          <a className="brand" href="#/beranda"><Logo putih /><span>LARAS<small>UMKM</small></span></a>
          <TutupMenu onClose={tutupSidebar} sibuk={menutup} />
        </div>
        <nav aria-label="Menu utama"><NavList current={parts[0]} /></nav>
        {tour && <ModePanduan tour={tour.k} n={tour.n} onStop={() => setTour(null)} />}
      </aside>
      <div className="body">
        <div className="top">
          <a className="brand small" href="#/beranda" aria-label="Beranda LARAS"><Logo size={30} /></a>
          {tutup && <button type="button" className="buka" ref={buka} aria-label="Buka menu samping" onClick={() => aturSidebar(false)}><Logo size={28} /><CaretRight size={16} weight="bold" aria-hidden="true" /></button>}
          <span className="shop">{db.usaha.name}{!user && <a className="tag" href="#/pengaturan">Uji coba</a>}</span>
          <button type="button" className="find" onClick={() => setFind(true)}><MagnifyingGlass size={18} aria-hidden="true" /><span>Cari atau tanya Laras</span><kbd>/</kbd></button>
          <Btn kind="primary" href="#/jual/baru"><Plus size={18} weight="bold" aria-hidden="true" /><span>Catat<span className="long"> penjualan</span></span></Btn>
        </div>
        {user && SIMPAN[sync] && <div className="simpan-gagal" role="alert"><p>{SIMPAN[sync][0]}</p>{SIMPAN[sync][1] && <Btn onClick={muatUlang}>{SIMPAN[sync][1]}</Btn>}</div>}
        <main id="isi" key={path}>{parts[0] === 'panduan' ? <Guide onMulai={() => setPilih(true)} /> : route(parts)}</main>
      </div>
      <nav className="bottom" aria-label="Menu cepat">
        {MOBILE.map((id) => {
          const [, label, Icon] = flat.find((x) => x[0] === id)
          return <a key={id} href={`#/${id}`} aria-current={parts[0] === id ? 'page' : undefined}><Icon size={22} weight={parts[0] === id ? 'fill' : 'regular'} aria-hidden="true" />{label.replace(' dan margin', '')}</a>
        })}
        <button type="button" aria-haspopup="dialog" onClick={() => setMenu(true)}><List size={22} aria-hidden="true" />Menu</button>
      </nav>
      {menu && <Dialog title="Menu" onClose={() => setMenu(false)}><nav className="sheet" aria-label="Semua menu"><NavList current={parts[0]} onPick={() => setMenu(false)} /></nav></Dialog>}
      {pilih && <PilihPanduan onPick={mulai} onClose={() => setPilih(false)} />}
      {tour && <Tour key={tour.k} tour={tour.k} n={tour.n} setN={(n) => setTour({ ...tour, n })} onStop={() => setTour(null)} />}
      {find && <Finder nav={flat} onClose={() => setFind(false)} />}
    </div>
  )
}
