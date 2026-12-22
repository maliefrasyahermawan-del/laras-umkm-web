import { useStore } from '../store.jsx'
import { Btn, Empty, Page, Panel, WeekBars } from '../ui.jsx'
import { MARGIN_TIPIS, expiring, margin, moneyMap, openBills, report, stockStatus, usableMap, topProducts, unitCost, weekly } from '../lib/laras.js'
import { num, pct, rp, tgl } from '../lib/format.js'

function todos(db, today) {
  const out = []
  const stock = usableMap(db, today)
  for (const b of openBills(db, today)) {
    if (b.status === 'berjalan') continue
    const kapan = b.hari < 0 ? `lewat ${-b.hari} hari` : b.hari === 0 ? 'jatuh tempo hari ini' : `jatuh tempo ${b.hari} hari lagi`
    out.push({ key: b.doc.id, rank: b.hari < 0 ? 0 : 1, bad: b.hari < 0, href: '#/tagihan',
      text: b.kind === 'piutang' ? `Tagih ${b.doc.customer} ${rp(b.sisa)}` : `Bayar ${b.doc.supplier} ${rp(b.sisa)}`, sub: `Nota ${b.doc.id}, ${kapan}` })
  }
  for (const e of expiring(db, today)) {
    if (e.status === 'aman') continue
    const lewat = e.status === 'lewat'
    out.push({ key: `x${e.item.id}${e.exp}`, rank: lewat ? 0 : 1, bad: lewat, href: '#/stok/kedaluwarsa', text: lewat ? `Buang ${e.item.name} yang kedaluwarsa` : `Dahulukan ${e.item.name}`,
      sub: `${num(e.qty)} ${e.item.unit ?? 'pcs'} ${lewat ? `lewat ${-e.hari} hari` : e.hari === 0 ? 'habis hari ini' : `kedaluwarsa ${e.hari} hari lagi`}` })
  }
  const low = (list, kind, unit) => list.forEach((x) => {
    const s = stock.get(x.id) ?? 0
    const st = stockStatus(s, x.min)
    if (st === 'aman' || (x.min === 0 && !stock.has(x.id))) return
    const resep = x.costMode === 'resep'
    out.push({ key: x.id, rank: st === 'habis' ? 1 : 2, bad: st === 'habis', href: kind === 'product' && resep ? `#/stok/produksi-${x.id}` : '#/beli/baru',
      text: kind === 'product' && resep ? `Produksi lagi ${x.name}` : `Beli lagi ${x.name}`, sub: `Sisa ${num(s)} ${unit(x)}, batas aman ${num(x.min)}` })
  })
  low(db.products, 'product', () => 'pcs')
  low(db.materials, 'material', (m) => m.unit)
  for (const p of db.products) {
    const m = margin(p.price, unitCost(db, p))
    if (m < MARGIN_TIPIS) out.push({ key: `m${p.id}`, rank: m <= 0 ? 0 : 3, bad: m <= 0, href: `#/harga/${p.id}`, text: `Tinjau harga ${p.name}`, sub: `Margin ${pct(m)}, di bawah batas ${pct(MARGIN_TIPIS)}` })
  }
  return out.sort((a, b) => a.rank - b.rank)
}

const BAGIAN = [
  ['kas', 'Kas', 'siap dipakai', '#/kas'],
  ['piutang', 'Piutang', 'masih di pembeli', '#/tagihan'],
  ['produk', 'Barang jadi', 'senilai modalnya', '#/stok'],
  ['bahan', 'Bahan baku', 'belum diolah', '#/stok/bahan'],
]

export default function Home() {
  const { db, today } = useStore()
  const m = moneyMap(db, today)
  const total = BAGIAN.reduce((s, [k]) => s + Math.max(0, m[k]), 0)
  const awal = `${today.slice(0, 8)}01`
  const r = report(db, awal, today)
  const top = topProducts(db, awal, today).slice(0, 5)
  const list = todos(db, today)

  if (!db.products.length) return (
    <Page title="Beranda">
      <Panel><Empty title="Mulai dari katalog" action={<Btn kind="primary" href="#/panduan">Lihat langkah awal</Btn>}>Isi bahan dan produk dulu. Setelah itu penjualan pertama sudah bisa dicatat dan ringkasan muncul di sini.</Empty></Panel>
    </Page>
  )
  return (
    <Page title="Beranda" desc={<><b className="slogan">Laporan arus kas dan analisis usaha.</b> Sekali catat, untungnya langsung kelihatan.<span className="hari">{tgl(today)}</span></>}>
      <section aria-labelledby="uang">
        <div className="money-head">
          <h2 id="uang">Uang usahamu ada di mana</h2>
          <p><b>{rp(total)}</b>{m.utang > 0 && <span>, termasuk {rp(m.utang)} yang masih harus dibayar ke supplier</span>}</p>
        </div>
        {m.kas < 0 && <p className="form-error">Saldo kas tercatat minus. Catat modal awal atau uang masuk yang terlewat di menu Kas.</p>}
        <div className="money-bar" aria-hidden="true">{BAGIAN.map(([k]) => m[k] > 0 && <span key={k} className={k} style={{ flexGrow: m[k] / total }} />)}</div>
        <ul className="money-parts">
          {BAGIAN.map(([k, label, note, href]) => (
            <li key={k}><a href={href}><i className={k} aria-hidden="true" /><span>{label}</span><b>{rp(m[k])}</b><small>{total > 0 ? pct(Math.max(0, m[k]) / total) : '0%'} {note}</small></a></li>
          ))}
        </ul>
      </section>

      <div className="cols home-cols">
        <Panel title="Perlu ditindak" note={list.length ? `${list.length} hal, yang paling mendesak di atas` : undefined}>
          {list.length ? (
            <ul className="todo">
              {list.slice(0, 7).map((t) => <li key={t.key}><a href={t.href}><span><b>{t.text}</b><small className={t.bad ? 'bad' : ''}>{t.sub}</small></span></a></li>)}
            </ul>
          ) : <p className="calm">Tidak ada yang mendesak. Stok, tagihan, dan margin semuanya aman.</p>}
        </Panel>
        <Panel title="Laba bulan ini" actions={<a className="link" href="#/laporan">Buka laporan</a>}>
          <dl className="statement">
            <div><dt>Omzet dari {r.jumlahNota} nota</dt><dd>{rp(r.omzet)}</dd></div>
            <div><dt>Modal barang terjual</dt><dd>{rp(-r.hpp)}</dd></div>
            <div><dt>Biaya usaha</dt><dd>{rp(-r.totalBiaya)}</dd></div>
            {(r.lain > 0 || r.selisihStok !== 0 || r.buang !== 0) && <div><dt>{r.buang ? 'Kedaluwarsa, selisih stok, dan lainnya' : 'Pendapatan lain dan selisih stok'}</dt><dd>{rp(r.lain + r.selisihStok + r.buang)}</dd></div>}
            <div className="total"><dt>{r.laba < 0 ? 'Rugi' : 'Laba'}</dt><dd className={r.laba < 0 ? 'bad' : ''}>{rp(r.laba)}</dd></div>
          </dl>
        </Panel>
      </div>

      <div className="cols home-cols">
        <Panel title="Omzet dan laba, 8 minggu terakhir">
          <WeekBars title="Omzet dan laba per minggu" data={weekly(db, today)} a={{ key: 'omzet', label: 'Omzet' }} b={{ key: 'laba', label: 'Laba' }} />
        </Panel>
        <Panel title="Paling laku bulan ini">
          {top.length ? (
            <ol className="rank">
              {top.map((p) => <li key={p.id}><span>{p.name}<small>{num(p.qty)} terjual, untung {rp(p.laba)}</small></span><b>{rp(p.omzet)}</b></li>)}
            </ol>
          ) : <p className="calm">Belum ada penjualan bulan ini.</p>}
        </Panel>
      </div>
    </Page>
  )
}
