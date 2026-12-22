import { FileCsv, Printer } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Page, Panel, Table, download, useRange } from '../ui.jsx'
import { cashflow, report, topProducts } from '../lib/laras.js'
import { insightKas, insightLaba, insightProduk } from '../lib/insight.js'
import { addDays, daysBetween, num, pct, rp, tgl } from '../lib/format.js'

// Teks yang diawali = + - @ bisa dibaca sebagai rumus oleh Excel, jadi diberi tanda petik.
const csv = (v) => (typeof v === 'number' ? v : `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`)

/** Tabel bergaris untuk dicetak. rows: [sel..., gaya?] dengan gaya 'jumlah' untuk baris total. */
const Cetak = ({ no, judul, kepala, rows, children }) => (
  <section className="cetak-bagian">
    <table>
      <caption>Tabel {no}. {judul}</caption>
      <thead><tr>{kepala.map((k, i) => <th key={k} scope="col" className={i ? 'num' : ''}>{k}</th>)}</tr></thead>
      <tbody>{rows.map(({ sel, jumlah }, n) => <tr key={n} className={jumlah ? 'jumlah' : ''}>{sel.map((s, i) => <td key={i} className={i ? 'num' : ''}>{s}</td>)}</tr>)}</tbody>
    </table>
    <p>{children}</p>
  </section>
)

export default function Reports() {
  const { db, today } = useStore()
  const range = useRange('bulan')
  const { from, to } = range
  const r = report(db, from, to)
  const hari = daysBetween(from, to) + 1
  const lalu = report(db, addDays(from, -hari), addDays(from, -1))
  const top = topProducts(db, from, to)
  const kas = cashflow(db, from, to)
  const exportCsv = () => {
    const rows = [['Nota', 'Tanggal', 'Pembeli', 'Produk', 'Jumlah', 'Harga satuan', 'Modal satuan', 'Potongan nota', 'Status']]
    for (const s of db.sales) if (s.tgl >= from && s.tgl <= to) for (const i of s.items) rows.push([s.id, s.tgl, s.customer || 'Umum', i.name, i.qty, i.price, i.cost, s.discount, s.batal ? 'Batal' : 'Sah'])
    download(`laras-penjualan-${from}-${to}.csv`, `\uFEFF${rows.map((x) => x.map(csv).join(';')).join('\r\n')}`, 'text/csv')
  }
  const persen = (v) => (r.omzet > 0 ? pct(v / r.omzet) : '-')
  const baris = (nama, v, jumlah) => ({ sel: [nama, rp(v), persen(v)], jumlah })
  return (
    <Page title="Laporan laba rugi" desc={`${db.usaha.name}, ${tgl(from)} sampai ${tgl(to)}`} actions={<><Btn onClick={exportCsv} disabled={!r.jumlahNota}><FileCsv size={18} aria-hidden="true" />Unduh penjualan (CSV)</Btn><Btn kind="primary" onClick={() => print()}><Printer size={18} aria-hidden="true" />Cetak atau simpan PDF</Btn></>}>
      <div className="stack no-print">
        {range.picker}
        <div className="cols report">
          <Panel>
            <dl className="statement wide">
              <div><dt>Omzet dari {r.jumlahNota} nota</dt><dd>{rp(r.omzet)}</dd></div>
              <div><dt>Modal barang terjual<small>Bahan, upah, dan biaya lain dari barang yang sudah laku</small></dt><dd>{rp(-r.hpp)}</dd></div>
              <div className="total"><dt>Laba kotor</dt><dd>{rp(r.labaKotor)}</dd></div>
              {Object.entries(r.biaya).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{rp(-v)}</dd></div>)}
              {r.lain > 0 && <div><dt>Pendapatan lain</dt><dd>{rp(r.lain)}</dd></div>}
              {r.buang !== 0 && <div><dt>Barang kedaluwarsa<small>Modal dari barang yang harus dibuang</small></dt><dd>{rp(r.buang)}</dd></div>}
              {r.selisihStok !== 0 && <div><dt>Selisih hitung fisik<small>Barang rusak, hilang, atau ditemukan kembali</small></dt><dd>{rp(r.selisihStok)}</dd></div>}
              <div className="total final"><dt>{r.laba < 0 ? 'Rugi bersih' : 'Laba bersih'}{r.omzet > 0 && <small>{pct(r.laba / r.omzet)} dari omzet</small>}</dt><dd className={r.laba < 0 ? 'bad' : ''}>{rp(r.laba)}</dd></div>
            </dl>
          </Panel>
          <div className="stack">
            <Panel title="Artinya untuk usahamu"><p>{insightLaba(r, lalu)}</p></Panel>
            <Panel title="Simulasi PPh final 0,5%">
              <p className="big">{rp(r.pph)}</p>
              <p>{db.usaha.bentuk === 'perorangan' ? (r.pph ? `Dihitung dari ${rp(r.dasarPph)}, yaitu omzet di atas Rp500 juta setahun.` : 'Omzet tahun ini belum melewati Rp500 juta, jadi belum kena untuk usaha perorangan.') : `Dihitung dari seluruh omzet ${rp(r.dasarPph)}.`}</p>
              <p className="note">Perkiraan dari catatan di LARAS, bukan tagihan pajak. Cek ketentuan terbaru di situs DJP.</p>
            </Panel>
          </div>
        </div>
        <Panel title="Kinerja per produk" note={top.length ? insightProduk(top) : undefined}>
          <Table caption="Kinerja per produk" rows={top} rowKey={(p) => p.id} empty={<Empty title="Belum ada penjualan di periode ini">Pilih periode lain untuk melihat laporannya.</Empty>} cols={[
            { label: 'Produk', main: true, cell: (p) => p.name },
            { label: 'Terjual', num: true, cell: (p) => num(p.qty) },
            { label: 'Omzet', num: true, cell: (p) => rp(p.omzet) },
            { label: 'Untung kotor', num: true, cell: (p) => rp(p.laba) },
            { label: 'Margin', num: true, cell: (p) => pct(p.omzet > 0 ? p.laba / p.omzet : 0) },
          ]} />
        </Panel>
        <p className="note">Belanja bahan tidak langsung mengurangi laba. Nilainya masuk sebagai modal saat barangnya terjual. Upah dan listrik produksi sudah termasuk di modal itu.</p>
      </div>

      <div className="cetak">
        <header><h2>{db.usaha.name}</h2><p>{[db.usaha.category, db.usaha.location].filter(Boolean).join(', ')}</p></header>
        <h3>Laporan usaha {tgl(from)} sampai {tgl(to)}</h3>
        <Cetak no={1} judul="Laba rugi" kepala={['Keterangan', 'Jumlah', 'Dari omzet']} rows={[
          baris(`Omzet (${r.jumlahNota} nota)`, r.omzet), baris('Modal barang terjual', -r.hpp), baris('Laba kotor', r.labaKotor, true),
          ...Object.entries(r.biaya).map(([k, v]) => baris(k, -v)),
          ...(r.lain ? [baris('Pendapatan lain', r.lain)] : []), ...(r.buang ? [baris('Barang kedaluwarsa', r.buang)] : []), ...(r.selisihStok ? [baris('Selisih hitung fisik', r.selisihStok)] : []),
          baris(r.laba < 0 ? 'Rugi bersih' : 'Laba bersih', r.laba, true),
        ]}>{insightLaba(r, lalu)}</Cetak>
        <Cetak no={2} judul="Kinerja per produk" kepala={['Produk', 'Terjual', 'Omzet', 'Untung kotor', 'Margin']} rows={top.length ? [
          ...top.map((p) => ({ sel: [p.name, num(p.qty), rp(p.omzet), rp(p.laba), pct(p.omzet > 0 ? p.laba / p.omzet : 0)] })),
          { sel: ['Jumlah', num(top.reduce((s, p) => s + p.qty, 0)), rp(r.omzet), rp(r.labaKotor), persen(r.labaKotor)], jumlah: true },
        ] : [{ sel: ['Belum ada penjualan', '-', '-', '-', '-'] }]}>{insightProduk(top)}</Cetak>
        <Cetak no={3} judul="Arus kas" kepala={['Keterangan', 'Masuk', 'Keluar']} rows={[
          ...kas.perMasuk.map(([k, v]) => ({ sel: [k, rp(v), '-'] })), ...kas.perKeluar.map(([k, v]) => ({ sel: [k, '-', rp(v)] })),
          { sel: ['Jumlah', rp(kas.masuk), rp(kas.keluar)], jumlah: true },
        ]}>{insightKas(kas)}</Cetak>
        <footer>Dicetak {tgl(today)} dari LARAS UMKM. Laba dihitung saat barang terjual, sedangkan arus kas dihitung saat uang berpindah, jadi keduanya wajar berbeda.</footer>
      </div>
    </Page>
  )
}
