import { useState } from 'react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Field, FormDialog, Page, Panel, Qty, Search, Table, Tabs, Tag } from '../ui.jsx'
import { addProduction, countStock, discardExpired, expiring, productionNeeds, stockMap, stockStatus, unitCost } from '../lib/laras.js'
import { addDays, num, rp, tgl } from '../lib/format.js'

const JENIS = { awal: 'Stok awal', jual: 'Penjualan', beli: 'Pembelian', produksi: 'Produksi', opname: 'Hitung fisik', buang: 'Dibuang, kedaluwarsa', batal: 'Pembatalan' }

function Produce({ productId, onClose }) {
  const { db, run, today } = useStore()
  const list = db.products.filter((p) => p.costMode === 'resep')
  const [f, setF] = useState({ tgl: today, productId: productId ?? list[0]?.id ?? '', qty: 1 })
  const p = list.find((x) => x.id === f.productId)
  const needs = p ? productionNeeds(db, p, f.qty, f.tgl) : []
  return (
    <FormDialog title="Catat produksi" submit="Simpan produksi" onClose={onClose} onSave={() => run((d) => addProduction(d, f), 'Produksi tersimpan. Bahan berkurang, stok produk bertambah.')}>
      <Field label="Produk"><select value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}>{!p && <option value="">Pilih produk</option>}{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
      <div className="form two">
        <Field label="Jumlah jadi"><Qty value={f.qty} onChange={(qty) => setF({ ...f, qty })} /></Field>
        <Field label="Tanggal"><input type="date" max={today} value={f.tgl} onChange={(e) => setF({ ...f, tgl: e.target.value })} /></Field>
      </div>
      {needs.length > 0 && <div><h3>Bahan yang terpakai</h3><ul className="needs">{needs.map((n) => <li key={n.material.id}><span>{n.material.name}<small>tersedia {num(n.have)} {n.material.unit}</small></span><b>{num(n.need)} {n.material.unit}</b>{n.short > 0 && <Tag tone="bad">Kurang {num(n.short)}</Tag>}</li>)}</ul></div>}
      {p?.shelf > 0 && f.tgl && <p className="info">Hasilnya tahan sampai {tgl(addDays(f.tgl, p.shelf))}.</p>}
      <p className="note">Bayar upah dicatat terpisah di menu Kas saat uangnya keluar.</p>
    </FormDialog>
  )
}

function Count({ item, kind, stock, onClose }) {
  const { run, today } = useStore()
  const [actual, setActual] = useState(stock)
  const [note, setNote] = useState('')
  const diff = Math.round((actual - stock) * 1e4) / 1e4
  return (
    <FormDialog title={`Hitung fisik ${item.name}`} submit="Simpan hasil hitung" onClose={onClose} onSave={() => run((d) => countStock(d, { tgl: today, kind, refId: item.id, actual, note }), 'Hasil hitung fisik tersimpan.')}>
      <p>Menurut catatan ada <b>{num(stock)} {item.unit ?? 'pcs'}</b>. Berapa yang benar-benar ada?</p>
      <Field label="Jumlah sebenarnya" hint={diff ? `Selisih ${diff > 0 ? '+' : ''}${num(diff)} akan dicatat.` : 'Sama dengan catatan.'}><Qty value={actual} onChange={setActual} /></Field>
      <Field label="Alasan (boleh kosong)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Rusak, hilang, atau salah catat" /></Field>
    </FormDialog>
  )
}

export default function Stock({ arg }) {
  const { db, run, today } = useStore()
  const direct = arg?.startsWith('produksi-') ? arg.slice(9) : null
  const [tab, setTab] = useState(arg === 'bahan' ? 'material' : arg === 'kedaluwarsa' ? 'exp' : 'product')
  const [q, setQ] = useState('')
  const [item, setItem] = useState('')
  const [make, setMake] = useState(!!direct)
  const [count, setCount] = useState(null)
  const [buang, setBuang] = useState(null)
  const stock = stockMap(db)
  const all = { product: db.products, material: db.materials }
  const name = (kind, id) => all[kind].find((x) => x.id === id)
  const match = (s) => s.toLowerCase().includes(q.trim().toLowerCase())

  const batas = expiring(db, today)
  const lewat = batas.filter((e) => e.status === 'lewat').length
  const rows = tab === 'riwayat' || tab === 'exp' ? [] : all[tab].filter((x) => match(x.name)).map((x) => {
    const s = stock.get(x.id) ?? 0
    const cost = tab === 'material' ? x.price : unitCost(db, x)
    return { ...x, s, st: stockStatus(s, x.min), nilai: s * cost }
  }).sort((a, b) => a.s / (a.min || 1) - b.s / (b.min || 1))

  // Sisa berjalan dihitung dari catatan paling awal, lalu ditampilkan dari yang terbaru.
  const sisa = new Map()
  const moves = db.moves.map((m, i) => { const left = Math.round(((sisa.get(m.refId) ?? 0) + m.qty) * 1e4) / 1e4; sisa.set(m.refId, left); return { ...m, left, i } })
    .filter((m) => (!item || m.refId === item) && match(name(m.kind, m.refId)?.name ?? '')).reverse()

  const history = (id) => { setItem(id); setQ(''); setTab('riwayat') }
  const canMake = db.products.some((p) => p.costMode === 'resep')
  return (
    <Page title="Persediaan" desc="Stok dihitung dari riwayat masuk dan keluar, bukan angka yang bisa ditimpa." actions={canMake && <Btn kind="primary" onClick={() => setMake(true)}>Catat produksi</Btn>}>
      <Panel>
        <div className="toolbar">
          <Tabs label="Jenis persediaan" value={tab} onChange={(t) => { setTab(t); setItem('') }} options={[['product', 'Barang jadi'], ['material', 'Bahan baku'], ['exp', lewat ? `Kedaluwarsa (${lewat})` : 'Kedaluwarsa'], ['riwayat', 'Riwayat']]} />
          <Search label="Cari nama" value={q} onChange={setQ} />
          {tab === 'riwayat' && item && <Btn onClick={() => setItem('')}>Tampilkan semua barang</Btn>}
        </div>
        {tab === 'exp' ? (
          <Table caption="Batas simpan per kelompok barang" rows={batas.filter((e) => match(e.item.name))} rowKey={(e) => e.item.id + e.exp}
            empty={q ? <Empty title="Tidak ditemukan" action={<Btn onClick={() => setQ('')}>Hapus pencarian</Btn>}>Coba nama lain.</Empty> : <Empty title="Tidak ada barang yang punya batas simpan">Isi masa simpan di data produk atau bahan. Setelah itu setiap barang masuk dipantau tanggalnya di sini.</Empty>}
            cols={[
              { label: 'Barang', main: true, cell: (e) => <>{e.item.name}<small className="block-note">{e.kind === 'product' ? 'Barang jadi' : 'Bahan baku'}</small></> },
              { label: 'Status', cell: (e) => <Tag tone={{ lewat: 'bad', segera: 'warn' }[e.status]}>{e.hari < 0 ? `Lewat ${-e.hari} hari` : e.hari === 0 ? 'Hari terakhir' : `${e.hari} hari lagi`}</Tag> },
              { label: 'Baik sampai', cell: (e) => tgl(e.exp) },
              { label: 'Jumlah', num: true, cell: (e) => <b>{num(e.qty)} {e.item.unit ?? 'pcs'}</b> },
              { label: 'Tindakan', hideLabel: true, cell: (e) => e.status === 'lewat' ? <button type="button" className="link" onClick={() => setBuang(e)} aria-label={`Buang ${e.item.name}`}>Buang</button> : e.kind === 'product' && e.status === 'segera' ? <a className="link" href={`#/harga/${e.item.id}`} aria-label={`Atur harga ${e.item.name}`}>Atur harga</a> : null },
            ]} />
        ) : tab === 'riwayat' ? (
          <Table caption="Riwayat pergerakan stok" rows={moves} rowKey={(m) => m.i} empty={<Empty title="Belum ada pergerakan">Penjualan, pembelian, produksi, dan hitung fisik akan tercatat di sini.</Empty>}
            cols={[
              { label: 'Barang', main: true, cell: (m) => name(m.kind, m.refId)?.name },
              { label: 'Tanggal', cell: (m) => tgl(m.tgl) },
              { label: 'Sebab', cell: (m) => <>{JENIS[m.type]}{/^P[JB]/.test(m.doc) ? <> <a className="link" href={`#/${m.doc.startsWith('PJ') ? 'jual' : 'beli'}/${m.doc}`}>{m.doc}</a></> : ''}{m.note && <small className="block-note">{m.note}</small>}</> },
              { label: 'Perubahan', num: true, cell: (m) => <b className={m.qty > 0 ? 'in' : ''}>{m.qty > 0 ? '+' : ''}{num(m.qty)}</b> },
              { label: 'Sisa', num: true, cell: (m) => `${num(m.left)} ${name(m.kind, m.refId)?.unit ?? 'pcs'}` },
            ]} />
        ) : (
          <Table caption={tab === 'product' ? 'Stok barang jadi' : 'Stok bahan baku'} rows={rows} rowKey={(x) => x.id}
            empty={q ? <Empty title="Tidak ditemukan" action={<Btn onClick={() => setQ('')}>Hapus pencarian</Btn>}>Coba nama lain.</Empty> : <Empty title="Belum ada barang" action={<Btn kind="primary" href={tab === 'product' ? '#/produk/baru' : '#/supplier'}>{tab === 'product' ? 'Tambah produk' : 'Tambah bahan'}</Btn>}>Daftarkan dulu, lalu stoknya terpantau di sini.</Empty>}
            cols={[
              { label: 'Nama', main: true, cell: (x) => <>{x.name}{tab === 'material' && <small className="block-note">{db.suppliers.find((s) => s.id === x.supplierId)?.name}</small>}</> },
              { label: 'Status', cell: (x) => <Tag>{x.st[0].toUpperCase() + x.st.slice(1)}</Tag> },
              { label: 'Stok', num: true, cell: (x) => <b>{num(x.s)} {x.unit ?? 'pcs'}</b> },
              { label: 'Batas', num: true, cell: (x) => num(x.min) },
              { label: 'Nilai modal', num: true, cell: (x) => rp(x.nilai) },
              { label: 'Tindakan', hideLabel: true, cell: (x) => <><button type="button" className="link" onClick={() => history(x.id)} aria-label={`Riwayat ${x.name}`}>Riwayat</button><button type="button" className="link" onClick={() => setCount(x)} aria-label={`Hitung fisik ${x.name}`}>Hitung fisik</button></> },
            ]} />
        )}
      </Panel>
      {make && <Produce productId={direct} onClose={() => { setMake(false); if (direct) location.hash = '#/stok' }} />}
      {buang && <FormDialog title={`Buang ${buang.item.name}?`} submit="Buang dari stok" danger onClose={() => setBuang(null)} onSave={() => run((d) => discardExpired(d, { tgl: today, kind: buang.kind, refId: buang.item.id }), `${buang.item.name} yang kedaluwarsa dikeluarkan dari stok.`)}>
        <p>Semua {buang.item.name} yang sudah lewat, {num(batas.filter((e) => e.item.id === buang.item.id && e.status === 'lewat').reduce((s, e) => s + e.qty, 0))} {buang.item.unit ?? 'pcs'}, dikeluarkan dari stok. Modalnya tercatat sebagai kerugian di laporan.</p>
      </FormDialog>}
      {count && <Count item={count} kind={tab} stock={count.s} onClose={() => setCount(null)} />}
    </Page>
  )
}
