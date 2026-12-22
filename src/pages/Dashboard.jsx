import { useState } from 'react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Page, Panel, WeekBars, useRange } from '../ui.jsx'
import { MARGIN_TIPIS, breakEven, cashBalance, cashflow, expiring, margin, moneyMap, openBills, report, stockStatus, topProducts, unitCost, usableMap, weekly } from '../lib/laras.js'
import { kelompok, pembelian, penjualan, perHari, ringkas, saldoHarian, tahanStok } from '../lib/dash.js'
import { LEGAL_GROUPS } from '../lib/legal.js'
import { num, pct, rp, rpShort, tgl, tglShort } from '../lib/format.js'

const JENIS = [['', 'Dashboard umum'], ['harian', 'Catat harian'], ['barang', 'Barang'], ['keputusan', 'Keputusan'], ['administrasi', 'Administrasi']]
const jumlah = (list, f = (x) => x[1]) => list.reduce((s, x) => s + f(x), 0)

const Kotak = ({ isi }) => (
  <ul className="kotak">{isi.map(([label, nilai, ket, href, buruk]) => <li key={label}><a href={href}><span>{label}</span><b className={buruk ? 'bad' : ''}>{nilai}</b><small>{ket}</small></a></li>)}</ul>
)

/** Diagram lingkaran dengan daftar nilainya. Warna mengikuti urutan, nama dan angka selalu tertulis. */
function Donat({ data, format = rp, tengah, satuan }) {
  const [on, setOn] = useState(null)
  const total = jumlah(data)
  if (!total) return <p className="calm">Belum ada data pada periode ini.</p>
  let awal = 0
  const R = 42
  const K = 2 * Math.PI * R
  return (
    <div className="donat">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {data.map(([nama, v], i) => {
          const p = (v / total) * K
          const el = <circle key={nama} className={`iris w${i} ${on !== null && on !== i ? 'redup' : ''}`} cx="60" cy="60" r={R} strokeDasharray={`${Math.max(.5, p - (data.length > 1 ? 1.6 : 0))} ${K}`} strokeDashoffset={-awal} transform="rotate(-90 60 60)" onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)} />
          awal += p
          return el
        })}
        <text x="60" y="58" className="d-angka">{on === null ? tengah ?? (format === rp ? rpShort(total) : num(total)) : pct(data[on][1] / total)}</text>
        <text x="60" y="72" className="d-ket">{on === null ? satuan ?? 'total' : 'bagian'}</text>
      </svg>
      <ul>{data.map(([nama, v], i) => <li key={nama} onMouseEnter={() => setOn(i)} onMouseLeave={() => setOn(null)}><i className={`w${i}`} aria-hidden="true" /><span>{nama}</span><b>{format(v)}</b><small>{pct(v / total)}</small></li>)}</ul>
    </div>
  )
}

/** Batang mendatar. batas: garis penanda, misalnya margin minimal. */
function Batang({ data, format = rp, batas, buruk = () => false, kosong = 'Belum ada data pada periode ini.' }) {
  if (!data.length || !data.some(([, v]) => v)) return <p className="calm">{kosong}</p>
  const max = Math.max(...data.map(([, v]) => v), batas ?? 0) || 1
  return (
    <ul className="batang">{data.map(([nama, v]) => (
      <li key={nama}><span>{nama}</span><b className={buruk(v) ? 'bad' : ''}>{format(v)}</b>
        <i aria-hidden="true"><i className={buruk(v) ? 'buruk' : ''} style={{ width: `${(Math.max(0, v) / max) * 100}%` }} />{batas && <u style={{ left: `${(batas / max) * 100}%` }} />}</i></li>
    ))}</ul>
  )
}

/** Batang tegak untuk urutan waktu atau rentang. */
function Tegak({ data, format = rpShort }) {
  const max = Math.max(...data.map(([, v]) => v))
  if (!max) return <p className="calm">Belum ada data pada periode ini.</p>
  return <ul className="tegak">{data.map(([nama, v]) => <li key={nama}><b>{v ? format(v) : ''}</b><i aria-hidden="true" className={v === max ? 'puncak' : ''} style={{ height: `calc((100% - 3.2rem) * ${v / max})` }} /><span>{nama}</span></li>)}</ul>
}

function Garis({ data, nama }) {
  const [on, setOn] = useState(null)
  const nilai = data.map(([, v]) => v)
  const lo = Math.min(0, ...nilai)
  const hi = Math.max(1, ...nilai)
  const x = (i) => (data.length > 1 ? (i / (data.length - 1)) * 600 : 300)
  const y = (v) => 150 - ((v - lo) / (hi - lo)) * 140
  const jalur = data.map(([, v], i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('')
  const i = on ?? data.length - 1
  return (
    <figure className="garis">
      <figcaption className="readout" aria-live="polite">{tgl(data[i][0])}: <b>{rp(data[i][1])}</b></figcaption>
      <div className="garis-plot">
        <svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
          <path d={`${jalur}L${x(data.length - 1)} 160L${x(0)} 160Z`} className="isi" /><path d={jalur} className="tepi" />
          <line x1={x(i)} x2={x(i)} y1="0" y2="160" />
        </svg>
        <input type="range" min="0" max={data.length - 1} value={i} aria-label={`${nama}, pilih tanggal`} aria-valuetext={`${tgl(data[i][0])}, ${rp(data[i][1])}`} onChange={(e) => setOn(Number(e.target.value))}
          onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOn(Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left) / r.width) * (data.length - 1))))) }} />
      </div>
      <div className="garis-kaki" aria-hidden="true"><span>{tglShort(data[0][0])}</span><span>{tglShort(data.at(-1)[0])}</span></div>
    </figure>
  )
}

/* ---------- Data yang dipakai lebih dari satu dashboard ---------- */

function statusStok(db, today) {
  const s = usableMap(db, today)
  const hitung = { Aman: 0, Menipis: 0, Habis: 0 }
  for (const x of [...db.products, ...db.materials]) if (x.min > 0 || s.has(x.id)) hitung[{ aman: 'Aman', menipis: 'Menipis', habis: 'Habis' }[stockStatus(s.get(x.id) ?? 0, x.min)]]++
  return hitung
}
const semuaMargin = (db) => db.products.map((p) => [p.name, margin(p.price, unitCost(db, p))]).sort((a, b) => a[1] - b[1])
function legal(db) {
  const st = (d) => db.legal[d.id]?.status ?? 'Belum'
  const docs = LEGAL_GROUPS.flatMap((g) => g.docs)
  const n = (x) => docs.filter((d) => st(d) === x).length
  return { sudah: n('Sudah'), perlu: docs.length - n('Tidak perlu'), status: ['Sudah', 'Diurus', 'Belum'].map((x) => [x, n(x)]),
    grup: LEGAL_GROUPS.map((g) => { const p = g.docs.filter((d) => st(d) !== 'Tidak perlu'); return [g.title, p.length ? p.filter((d) => st(d) === 'Sudah').length / p.length : 1] }) }
}
const Rincian = ({ ke }) => <Btn href={`#/dashboard/${ke}`}>Lihat rinci</Btn>
const uang = (db, today) => { const m = moneyMap(db, today); return [['Kas', m.kas], ['Piutang', m.piutang], ['Barang jadi', m.produk], ['Bahan baku', m.bahan]].filter(([, v]) => v > 0) }

/* ---------- Isi tiap dashboard ---------- */

function Umum({ db, today, from, to }) {
  const r = report(db, from, to)
  const c = cashflow(db, from, to)
  const st = statusStok(db, today)
  const exp = expiring(db, today).filter((e) => e.status !== 'aman')
  const mg = semuaMargin(db)
  const l = legal(db)
  const bills = openBills(db, today)
  return (
    <>
      <Kotak isi={[
        ['Omzet', rp(r.omzet), `${r.jumlahNota} nota`, '#/dashboard/harian'],
        [r.laba < 0 ? 'Rugi bersih' : 'Laba bersih', rp(Math.abs(r.laba)), r.omzet ? `${pct(r.laba / r.omzet)} dari omzet` : 'belum ada omzet', '#/dashboard/keputusan', r.laba < 0],
        ['Kas saat ini', rp(cashBalance(db)), `${c.bersih < 0 ? 'turun' : 'naik'} ${rp(Math.abs(c.bersih))} periode ini`, '#/kas', cashBalance(db) < 0],
        ['Perlu ditindak', num(st.Habis + st.Menipis + exp.length + bills.filter((b) => b.status === 'terlambat').length), 'stok, kedaluwarsa, dan tagihan', '#/beranda'],
      ]} />
      <div className="cols detail">
        <Panel title="Omzet dan laba, 8 minggu terakhir"><WeekBars title="Omzet dan laba per minggu" data={weekly(db, today)} a={{ key: 'omzet', label: 'Omzet' }} b={{ key: 'laba', label: 'Laba' }} /></Panel>
        <Panel title="Uang usaha ada di mana"><Donat data={uang(db, today)} /></Panel>
      </div>
      <div className="cols even">
        <Panel title="Catat harian" note={`Pembelian ${rp(jumlah(pembelian(db, from, to), (p) => p.total))} di periode ini.`} actions={<Rincian ke="harian" />}><Batang data={[['Uang masuk', c.masuk], ['Uang keluar', c.keluar]]} /></Panel>
        <Panel title="Barang" note={exp.length ? `${exp.length} kelompok barang lewat atau hampir kedaluwarsa.` : 'Tidak ada yang mendekati kedaluwarsa.'} actions={<Rincian ke="barang" />}><Donat data={Object.entries(st)} format={num} satuan="barang" /></Panel>
        <Panel title="Keputusan" note="Tiga produk dengan margin paling tipis." actions={<Rincian ke="keputusan" />}><Batang data={mg.slice(0, 3)} format={pct} batas={MARGIN_TIPIS} buruk={(v) => v < MARGIN_TIPIS} /><p className="note">Garis tegak adalah batas margin {pct(MARGIN_TIPIS)}.</p></Panel>
        <Panel title="Administrasi" note={`${l.sudah} dari ${l.perlu} dokumen beres, ${db.customers.length} pelanggan tercatat.`} actions={<Rincian ke="administrasi" />}><Donat data={l.status} format={num} satuan="dokumen" /></Panel>
      </div>
    </>
  )
}

function Harian({ db, today, from, to }) {
  const jual = penjualan(db, from, to)
  const beli = pembelian(db, from, to)
  const omzet = jumlah(jual, (s) => s.total)
  const belanja = jumlah(beli, (p) => p.total)
  const c = cashflow(db, from, to)
  const bills = openBills(db, today)
  const tagihan = (k) => jumlah(bills.filter((b) => b.kind === k), (b) => b.sisa)
  const jatuh = (b) => (b.hari === null || b.hari > 14 ? 'Lebih dari 14 hari' : b.hari < 0 ? 'Sudah lewat' : b.hari <= 7 ? '0 sampai 7 hari' : '8 sampai 14 hari')
  const tempo = kelompok(bills, jatuh, (b) => b.sisa)
  return (
    <>
      <Kotak isi={[
        ['Penjualan', rp(omzet), `${jual.length} nota`, '#/jual'], ['Rata-rata per nota', rp(jual.length ? omzet / jual.length : 0), 'nilai sekali belanja', '#/jual'],
        ['Pembelian', rp(belanja), `${beli.length} nota`, '#/beli'], ['Piutang', rp(tagihan('piutang')), 'masih di pembeli', '#/tagihan'], ['Utang', rp(tagihan('utang')), 'belum dibayar', '#/tagihan'],
      ]} />
      <Panel title="Saldo kas dari hari ke hari"><Garis data={saldoHarian(db, from, to)} nama="Saldo kas" /></Panel>
      <div className="cols even">
        <Panel title="Hari paling ramai" note="Omzet menurut hari dalam seminggu."><Tegak data={perHari(db, from, to)} /></Panel>
        <Panel title="Cara pembeli membayar"><Donat data={kelompok(db.payments.filter((p) => p.jenis === 'jual' && p.tgl >= from && p.tgl <= to), (p) => p.metode, (p) => p.jumlah)} satuan="diterima" /></Panel>
        <Panel title="Uang keluar untuk apa"><Donat data={ringkas(c.perKeluar)} satuan="keluar" /></Panel>
        <Panel title="Tagihan menurut jatuh tempo" note="Utang dan piutang yang belum lunas hari ini."><Batang data={['Sudah lewat', '0 sampai 7 hari', '8 sampai 14 hari', 'Lebih dari 14 hari'].flatMap((n) => tempo.filter(([k]) => k === n))} kosong="Semua tagihan sudah lunas." /></Panel>
      </div>
      <Panel title="Uang masuk dan keluar, 8 minggu terakhir"><WeekBars title="Uang masuk dan keluar per minggu" data={weekly(db, today)} a={{ key: 'masuk', label: 'Masuk' }} b={{ key: 'keluar', label: 'Keluar' }} /></Panel>
    </>
  )
}

function Barang({ db, today, from, to }) {
  const s = usableMap(db, today)
  const m = moneyMap(db, today)
  const st = statusStok(db, today)
  const exp = expiring(db, today)
  const n = (f) => exp.filter(f).length
  const buang = -report(db, from, to).buang
  const top = topProducts(db, from, to).slice(0, 8).sort((a, b) => b.qty - a.qty)
  const pakai = kelompok(db.moves.filter((v) => v.kind === 'material' && v.type === 'produksi' && v.tgl >= from && v.tgl <= to), (v) => db.materials.find((x) => x.id === v.refId)?.name, (v) => -v.qty * v.cost)
  return (
    <>
      <Kotak isi={[
        ['Nilai persediaan', rp(m.produk + m.bahan), 'dihitung dari modal', '#/stok'], ['Menipis atau habis', num(st.Menipis + st.Habis), `dari ${st.Aman + st.Menipis + st.Habis} barang`, '#/stok', st.Habis > 0],
        ['Sudah kedaluwarsa', num(n((e) => e.status === 'lewat')), 'kelompok perlu dibuang', '#/stok/kedaluwarsa', n((e) => e.status === 'lewat') > 0], ['Kerugian kedaluwarsa', rp(buang), 'dibuang di periode ini', '#/laporan'],
      ]} />
      <div className="cols even">
        <Panel title="Perkiraan stok habis" note="Dari kecepatan jual 30 hari terakhir."><Batang data={tahanStok(db, today).slice(0, 8)} format={(v) => (v ? `${v} hari` : 'Hari ini')} buruk={(v) => v <= 3} /></Panel>
        <Panel title="Kondisi stok"><Donat data={Object.entries(st)} format={num} satuan="barang" /></Panel>
        <Panel title="Paling banyak terjual"><Batang data={top.map((p) => [p.name, p.qty])} format={(v) => `${num(v)} pcs`} /></Panel>
        <Panel title="Nilai barang jadi per kategori"><Donat data={ringkas(kelompok(db.products, (p) => p.category || 'Tanpa kategori', (p) => Math.max(0, s.get(p.id) ?? 0) * unitCost(db, p)))} satuan="modal" /></Panel>
        {exp.length > 0 && <Panel title="Batas simpan barang" note="Jumlah kelompok barang menurut sisa harinya."><Tegak format={num} data={[['Lewat', n((e) => e.hari < 0)], ['0 sampai 7', n((e) => e.hari >= 0 && e.hari <= 7)], ['8 sampai 30', n((e) => e.hari > 7 && e.hari <= 30)], ['Di atas 30', n((e) => e.hari > 30)]]} /></Panel>}
        {pakai.length > 0 && <Panel title="Bahan yang paling banyak menyerap modal"><Batang data={pakai.slice(0, 6)} /></Panel>}
      </div>
    </>
  )
}

function Keputusan({ db, today, from, to }) {
  const r = report(db, from, to)
  const b = breakEven(db, today)
  const mg = semuaMargin(db)
  const top = [...topProducts(db, from, to)].sort((x, y) => y.laba - x.laba).slice(0, 8)
  const lain = -(r.buang + Math.min(0, r.selisihStok))
  const naik = db.materials.filter((x) => x.history.length > 1).map((x) => { const [a, z] = x.history.slice(-2); return [x.name, (z.price - a.price) / a.price] }).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1])
  return (
    <>
      <Kotak isi={[
        ['Margin kotor', r.omzet ? pct(r.labaKotor / r.omzet) : '-', 'dari seluruh penjualan', '#/harga'], ['Produk bermargin tipis', num(mg.filter(([, v]) => v < MARGIN_TIPIS).length), `di bawah ${pct(MARGIN_TIPIS)}`, '#/harga', mg.some(([, v]) => v < MARGIN_TIPIS)],
        ['Titik impas sebulan', b.impas === null ? '-' : rp(b.impas), `omzet 30 hari ${rp(b.omzet)}`, '#/kas', b.impas !== null && b.omzet < b.impas], ['Kas cukup untuk', b.hariBertahan === null ? '-' : `${num(b.hariBertahan)} hari`, 'biaya tetap tanpa penjualan', '#/kas'],
      ]} />
      <div className="cols even">
        <Panel title="Margin tiap produk" note={`Garis tegak adalah batas ${pct(MARGIN_TIPIS)}.`}><Batang data={mg} format={pct} batas={MARGIN_TIPIS} buruk={(v) => v < MARGIN_TIPIS} /></Panel>
        <div className="stack">
          <Panel title="Omzet habis untuk apa" note={r.laba < 0 ? `Pengeluaran melebihi omzet ${rp(-r.laba)}.` : undefined}><Donat data={[['Modal barang', r.hpp], ['Biaya usaha', r.totalBiaya], ['Kerugian stok', lain], ['Laba bersih', Math.max(0, r.laba)]].filter(([, v]) => v > 0)} satuan="omzet" /></Panel>
          <Panel title="Bahan yang harganya naik" actions={<a className="link" href="#/harga">Hitung dampaknya</a>}><Batang data={naik.slice(0, 5)} format={pct} kosong="Belum ada kenaikan harga bahan." /></Panel>
        </div>
      </div>
      <Panel title="Produk penyumbang untung terbesar"><Batang data={top.map((p) => [p.name, p.laba])} /></Panel>
      <Panel title="Omzet dan laba, 8 minggu terakhir"><WeekBars title="Omzet dan laba per minggu" data={weekly(db, today)} a={{ key: 'omzet', label: 'Omzet' }} b={{ key: 'laba', label: 'Laba' }} /></Panel>
    </>
  )
}

function Administrasi({ db, today, from, to }) {
  const l = legal(db)
  const jual = penjualan(db, from, to)
  const bernama = jual.filter((s) => s.customer)
  const kali = kelompok(bernama, (s) => s.customer, () => 1)
  const telat = openBills(db, today).filter((b) => b.status === 'terlambat' && b.kind === 'piutang')
  return (
    <>
      <Kotak isi={[
        ['Dokumen beres', `${l.sudah} dari ${l.perlu}`, 'yang kamu perlukan', '#/legalitas'], ['Pelanggan tercatat', num(db.customers.length), 'punya nama dan kontak', '#/pelanggan'],
        ['Belanja lebih dari sekali', num(kali.filter(([, v]) => v > 1).length), 'pelanggan di periode ini', '#/pelanggan'], ['Pelanggan telat bayar', num(telat.length), rp(jumlah(telat, (b) => b.sisa)), '#/tagihan', telat.length > 0],
      ]} />
      <div className="cols even">
        <Panel title="Status dokumen usaha" actions={<a className="link" href="#/legalitas">Buka checklist</a>}><Donat data={l.status} format={num} satuan="dokumen" /></Panel>
        <Panel title="Kelengkapan per kelompok"><Batang data={l.grup} format={pct} kosong="Belum ada dokumen yang ditandai sudah." /></Panel>
        <Panel title="Pelanggan dengan belanja terbesar"><Batang data={kelompok(bernama, (s) => s.customer, (s) => s.total).slice(0, 6)} kosong="Belum ada nota dengan nama pembeli." /></Panel>
        <Panel title="Penjualan bernama dan umum" note="Nota tanpa nama tidak bisa ditindaklanjuti."><Donat data={[['Pelanggan bernama', jumlah(bernama, (s) => s.total)], ['Pembeli umum', jumlah(jual.filter((s) => !s.customer), (s) => s.total)]].filter(([, v]) => v > 0)} /></Panel>
      </div>
    </>
  )
}

const ISI = { harian: Harian, barang: Barang, keputusan: Keputusan, administrasi: Administrasi }

export default function Dashboard({ arg = '' }) {
  const { db, today } = useStore()
  const { from, to, picker } = useRange('30')
  const Isi = ISI[arg] ?? Umum
  return (
    <Page title="Dashboard" desc="Kondisi usahamu dalam gambar. Klik kotak angka untuk membuka catatannya.">
      <div className="dash stack">
      <div className="dash-atas">
        <select aria-label="Jenis dashboard" value={ISI[arg] ? arg : ''} onChange={(e) => { location.hash = `#/dashboard${e.target.value ? `/${e.target.value}` : ''}` }}>{JENIS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        {picker}
      </div>
      {db.products.length ? <Isi db={db} today={today} from={from} to={to} /> : <Panel><Empty title="Dashboard masih kosong" action={<Btn kind="primary" href="#/produk/baru">Tambah produk</Btn>}>Grafiknya terisi sendiri setelah ada produk dan penjualan.</Empty></Panel>}
      </div>
    </Page>
  )
}
