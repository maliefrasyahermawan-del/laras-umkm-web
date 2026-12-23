import { useState } from 'react'
import { DeviceMobile, ForkKnife, TShirt } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Field, FormDialog, FormError, Logo } from '../ui.jsx'
import { PutarDemo } from '../Demo.jsx'
import { emptyDb, margin, priceForMargin, unitCost } from '../lib/laras.js'
import { demoDb } from '../lib/demo.js'
import { USAHA } from '../lib/demo-data.js'
import { pct, rp } from '../lib/format.js'

const IKON = { dapur: ForkKnife, batik: TShirt, toko: DeviceMobile }

/** Pilihan tiga usaha contoh, dipakai di halaman masuk dan Pengaturan. */
export const PilihUsaha = ({ onPick }) => (
  <ul className="usaha">{Object.entries(USAHA).map(([k, u]) => {
    const I = IKON[k]
    return <li key={k}><button type="button" onClick={() => onPick(k)}><I size={24} aria-hidden="true" /><span><b>{u.judul}</b><small>{u.usaha.name}. {u.ciri}.</small></span></button></li>
  })}</ul>
)

function Coba() {
  const { today } = useStore()
  const { bahan, produk, min, max, step } = USAHA.dapur.coba
  const [demo] = useState(() => demoDb(today, 'dapur'))
  const p = demo.products.find((x) => x.id === produk)
  const m0 = demo.materials.find((x) => x.id === bahan)
  const [harga, setHarga] = useState(m0.price)
  const cost = unitCost(demo, p, { [bahan]: harga })
  const awal = unitCost(demo, p)
  const m = margin(p.price, cost)
  return (
    <div className="demo-card">
      <label className="slider"><span>Harga ayam giling <b>{rp(harga)}</b> per kg</span>
        <input type="range" min={min} max={max} step={step} value={harga} onChange={(e) => setHarga(Number(e.target.value))} />
      </label>
      <dl aria-live="polite">
        <div><dt>Modal {p.name}</dt><dd>{rp(cost)}</dd></div>
        <div><dt>Harga jual sekarang</dt><dd>{rp(p.price)}</dd></div>
        <div className="total"><dt>Margin</dt><dd>{pct(m)}</dd></div>
      </dl>
      <div className="split" aria-hidden="true"><span style={{ width: `${(1 - m) * 100}%` }} /></div>
      <p>{harga === m0.price ? 'Geser harga ayamnya. Satu bungkus nugget butuh 0,35 kg.'
        : harga > m0.price ? `Agar margin tetap ${pct(margin(p.price, awal))}, jual di ${rp(priceForMargin(cost, margin(p.price, awal)))}.`
        : `Ayam lebih murah, untung per bungkus bertambah ${rp(awal - cost)}.`}</p>
    </div>
  )
}

function Masuk() {
  const { masuk } = useStore()
  const [f, setF] = useState({ email: '', sandi: '' })
  const [err, setErr] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const kirim = async (e) => {
    e.preventDefault()
    setSibuk(true)
    const m = await masuk('login', f)
    if (m) { setErr(m); setSibuk(false) } else location.hash = '#/beranda'
  }
  return (
    <form onSubmit={kirim} noValidate>
      <div className="form">
        <Field label="Email"><input type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Kata sandi"><input type="password" autoComplete="current-password" value={f.sandi} onChange={(e) => setF({ ...f, sandi: e.target.value })} /></Field>
      </div>
      <FormError>{err}</FormError>
      <Btn kind="primary big block" type="submit" disabled={sibuk}>{sibuk ? 'Memeriksa' : 'Masuk'}</Btn>
      <p className="note ganti">Belum punya akun? <a className="link" href="#/daftar">Daftar</a></p>
    </form>
  )
}

function Daftar() {
  const { masuk, today } = useStore()
  const [f, setF] = useState({ name: '', email: '', sandi: '', usaha: '', location: '', jenis: 'dapur', contoh: false })
  const [err, setErr] = useState(null)
  const [sibuk, setSibuk] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const kirim = async (e) => {
    e.preventDefault()
    if (!f.usaha.trim()) return setErr('Isi nama usaha terlebih dahulu.')
    setSibuk(true)
    const dasar = f.contoh ? { ...demoDb(today, f.jenis), demo: false } : emptyDb()
    const data = { ...dasar, usaha: { name: f.usaha.trim(), location: f.location.trim(), category: USAHA[f.jenis].judul, bentuk: 'perorangan' } }
    const m = await masuk('register', { name: f.name, email: f.email, sandi: f.sandi, data })
    if (m) { setErr(m); setSibuk(false) } else location.hash = f.contoh ? '#/beranda' : '#/panduan'
  }
  return (
    <form onSubmit={kirim} noValidate>
      <div className="form two">
        <Field label="Namamu"><input autoComplete="name" value={f.name} onChange={set('name')} /></Field>
        <Field label="Email"><input type="email" autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Kata sandi" hint="Minimal 8 karakter." className="full"><input type="password" autoComplete="new-password" value={f.sandi} onChange={set('sandi')} /></Field>
        <Field label="Nama usaha"><input autoComplete="organization" value={f.usaha} onChange={set('usaha')} /></Field>
        <Field label="Lokasi (boleh kosong)"><input value={f.location} onChange={set('location')} /></Field>
        <fieldset className="full jenis"><legend className="label">Jenis usaha</legend>
          {Object.entries(USAHA).map(([k, u]) => { const I = IKON[k]; return <label key={k}><input type="radio" name="jenis" value={k} checked={f.jenis === k} onChange={set('jenis')} /><I size={22} aria-hidden="true" />{u.judul}</label> })}
        </fieldset>
        <label className="check full"><input type="checkbox" checked={f.contoh} onChange={(e) => setF({ ...f, contoh: e.target.checked })} />Isi dengan data contoh supaya bisa langsung dicoba</label>
      </div>
      <FormError>{err}</FormError>
      <Btn kind="primary big block" type="submit" disabled={sibuk}>{sibuk ? 'Membuat akun' : 'Buat akun'}</Btn>
      <p className="note ganti">Sudah punya akun? <a className="link" href="#/masuk">Masuk</a></p>
    </form>
  )
}

export default function Welcome({ mode }) {
  const { run, today, akun, adaCoba, lanjutCoba } = useStore()
  const [baru, setBaru] = useState(false)
  const [err, setErr] = useState(null)
  const [ganti, setGanti] = useState(null)
  const lama = adaCoba()
  const daftar = mode === 'daftar'
  const isi = (k) => { const e = run(() => demoDb(today, k)); setErr(e); if (!e) location.hash = '#/beranda'; return e }
  return (
    <main className="welcome">
      <section className="welcome-main">
        <div className="brand dark"><Logo size={44} /><span>LARAS<small>UMKM</small></span></div>
        {akun ? <>
          <h1>{daftar ? 'Buat akun usahamu' : 'Masuk ke usahamu'}</h1>
          <div className="kartu-masuk">{daftar ? <Daftar /> : <Masuk />}</div>
        </> : <><h1>Coba tanpa daftar</h1><p>Akun belum tersedia di alamat ini. Semua fitur tetap bisa dicoba, datanya tersimpan di browser ini.</p></>}
        <div className="uji">
          <h2>{akun ? 'Atau langsung uji coba' : 'Pilih usaha contoh'}</h2>
          <p className="note">Tanpa akun, lengkap dengan catatan 10 minggu. Data hanya ada di browser ini.</p>
          {lama && <Btn className="block" onClick={() => { lanjutCoba(); location.hash = '#/beranda' }}>Lanjutkan uji coba {lama.usaha.name}</Btn>}
          <PilihUsaha onPick={(k) => (lama ? setGanti(k) : isi(k))} />
          <button type="button" className="link" onClick={() => setBaru(true)}>Mulai dari buku kosong</button>
          <PutarDemo kind="second" className="block" />
          <FormError>{err}</FormError>
        </div>
      </section>
      <section className="welcome-demo" aria-label="Coba ubah harga bahan">
        <h2>Harga bahan naik. Untungmu masih sisa berapa?</h2>
        <Coba />
      </section>
      {ganti && <FormDialog title="Ganti data uji coba?" submit="Ganti data" danger onClose={() => setGanti(null)} onSave={() => isi(ganti)}><p>Uji coba {lama.usaha.name} di browser ini akan diganti dengan {USAHA[ganti].usaha.name}. Catatan yang kamu tambahkan di sana ikut hilang.</p></FormDialog>}
      {baru && <NewShop lama={lama} onClose={() => setBaru(false)} />}
    </main>
  )
}

function NewShop({ lama, onClose }) {
  const { run } = useStore()
  const [f, setF] = useState({ name: '', location: '', category: '', bentuk: 'perorangan' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <FormDialog title="Mulai dari buku kosong" submit="Buat buku usaha" onClose={onClose}
      onSave={() => {
        const e = run(() => {
          if (!f.name.trim()) throw new Error('Isi nama usaha terlebih dahulu.')
          return { ...emptyDb(), usaha: { ...f, name: f.name.trim() } }
        }, 'Buku usaha siap. Ikuti langkah awal di halaman ini.')
        if (!e) location.hash = '#/panduan'
        return e
      }}>
      {lama && <p className="alert">Uji coba {lama.usaha.name} di browser ini akan diganti.</p>}
      <Field label="Nama usaha"><input value={f.name} onChange={set('name')} autoComplete="organization" /></Field>
      <Field label="Lokasi (boleh kosong)"><input value={f.location} onChange={set('location')} /></Field>
      <Field label="Bentuk usaha" hint="Dipakai untuk simulasi pajak."><select value={f.bentuk} onChange={set('bentuk')}><option value="perorangan">Perorangan</option><option value="badan">Badan usaha (CV atau PT)</option></select></Field>
    </FormDialog>
  )
}
