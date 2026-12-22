import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, CostEditor, Empty, Field, FormDialog, FormError, Money, Page, Panel, Qty, Search, Table, Tag } from '../ui.jsx'
import { MARGIN_TIPIS, margin, priceForMargin, removeItem, saveItem, stockMap, stockStatus, unitCost, usedBy } from '../lib/laras.js'
import { num, pct, rp } from '../lib/format.js'

const cap = (s) => s[0].toUpperCase() + s.slice(1)

export function Products() {
  const { db } = useStore()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [sort, setSort] = useState('name')
  const stock = stockMap(db)
  const rows = db.products.map((p) => { const cost = unitCost(db, p); const s = stock.get(p.id) ?? 0; return { ...p, modal: cost, m: margin(p.price, cost), s, st: stockStatus(s, p.min) } })
    .filter((p) => (!cat || p.category === cat) && `${p.name} ${p.sku}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : sort === 'margin' ? a.m - b.m : a.s - a.min - (b.s - b.min)))
  const add = <Btn kind="primary" href="#/produk/baru"><Plus size={18} weight="bold" aria-hidden="true" />Tambah produk</Btn>
  return (
    <Page title="Katalog produk" desc="Modal dihitung dari resep, jadi selalu mengikuti harga bahan terakhir." actions={add}>
      <Panel>
        <div className="toolbar">
          <Search label="Cari nama atau kode" value={q} onChange={setQ} />
          <select aria-label="Kategori" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Semua kategori</option>{[...new Set(db.products.map((p) => p.category).filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select>
          <select aria-label="Urutkan" value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">Urut nama</option><option value="margin">Margin terkecil dulu</option><option value="stok">Stok paling kritis dulu</option></select>
        </div>
        <Table caption="Katalog produk" rows={rows} rowKey={(p) => p.id}
          empty={db.products.length ? <Empty title="Tidak ada produk yang cocok" action={<Btn onClick={() => { setQ(''); setCat('') }}>Hapus saringan</Btn>}>Coba nama atau kategori lain.</Empty> : <Empty title="Katalog masih kosong" action={add}>Tambahkan produk pertama beserta resep atau modalnya.</Empty>}
          cols={[
            { label: 'Produk', main: true, cell: (p) => <a className="link" href={`#/produk/${p.id}`}>{p.name}</a> },
            { label: 'Kategori', cell: (p) => p.category || 'Tanpa kategori' },
            { label: 'Stok', num: true, cell: (p) => <>{p.st !== 'aman' && <Tag>{cap(p.st)}</Tag>} {num(p.s)}</> },
            { label: 'Modal', num: true, cell: (p) => rp(p.modal) },
            { label: 'Harga jual', num: true, cell: (p) => rp(p.price) },
            { label: 'Margin', num: true, cell: (p) => <a className="link" href={`#/harga/${p.id}`}>{p.m < MARGIN_TIPIS && <Tag>{p.m <= 0 ? 'Rugi' : 'Tipis'}</Tag>} {pct(p.m)}</a> },
          ]} />
      </Panel>
    </Page>
  )
}

export function ProductEdit({ id }) {
  const { db, run, today } = useStore()
  const found = db.products.find((p) => p.id === id)
  const isNew = id === 'baru'
  const [p, setP] = useState(found ?? { name: '', sku: '', category: '', price: 0, min: 0, shelf: 0, costMode: db.materials.length ? 'resep' : 'manual', cost: 0, labor: 0, overhead: 0, recipe: [{ materialId: '', qty: 0 }], tgl: today })
  const [opening, setOpening] = useState(0)
  const [err, setErr] = useState(null)
  const [del, setDel] = useState(false)
  const set = (patch) => { setErr(null); setP({ ...p, ...patch }) }
  if (!isNew && !found) return <Page title="Produk tidak ditemukan"><Panel><Empty title="Produk ini tidak ada" action={<Btn href="#/produk">Buka katalog</Btn>}>Mungkin sudah dihapus.</Empty></Panel></Page>
  const cost = unitCost(db, p)
  const m = margin(p.price, cost)
  const why = !isNew && usedBy(db, 'products', id)
  const save = (e) => {
    e.preventDefault()
    const msg = run((d) => saveItem(d, 'products', p, isNew ? opening : 0), isNew ? 'Produk ditambahkan ke katalog.' : 'Perubahan produk tersimpan.')
    if (msg) setErr(msg)
    else location.hash = '#/produk'
  }
  return (
    <Page title={isNew ? 'Tambah produk' : found.name}>
      <form className="cols detail" onSubmit={save}>
        <div className="stack">
          <Panel title="Data produk">
            <div className="form two">
              <Field label="Nama produk" className="full"><input value={p.name} onChange={(e) => set({ name: e.target.value })} /></Field>
              <Field label="Kode (boleh kosong)"><input value={p.sku} onChange={(e) => set({ sku: e.target.value })} /></Field>
              <Field label="Kategori"><input list="kategori" value={p.category} onChange={(e) => set({ category: e.target.value })} /><datalist id="kategori">{[...new Set(db.products.map((x) => x.category))].map((c) => <option key={c} value={c} />)}</datalist></Field>
              <Field label="Batas stok menipis" hint="LARAS mengingatkan saat stok sampai di angka ini."><Qty value={p.min} onChange={(min) => set({ min })} /></Field>
              <Field label="Masa simpan (hari)" hint="Kosongkan bila tidak bisa kedaluwarsa."><Qty value={p.shelf ?? 0} onChange={(shelf) => set({ shelf })} /></Field>
              {isNew && <Field label="Stok saat ini"><Qty value={opening} onChange={setOpening} /></Field>}
            </div>
          </Panel>
          <Panel title="Modal per produk">
            <CostEditor p={p} set={set} />
          </Panel>
        </div>
        <Panel title="Harga jual" className="sticky">
          <Field label="Harga jual"><Money value={p.price} onChange={(price) => set({ price })} /></Field>
          <dl className="statement">
            <div><dt>Modal</dt><dd>{rp(cost)}</dd></div>
            <div><dt>Untung per produk</dt><dd className={p.price < cost ? 'bad' : ''}>{rp(p.price - cost)}</dd></div>
            <div className="total"><dt>Margin</dt><dd>{p.price ? pct(m) : 'Isi harga'}</dd></div>
          </dl>
          {cost > 0 && m < MARGIN_TIPIS && <p className="alert">Untuk margin {pct(MARGIN_TIPIS)}, jual minimal {rp(priceForMargin(cost, MARGIN_TIPIS))}. <button type="button" className="link" onClick={() => set({ price: priceForMargin(cost, MARGIN_TIPIS) })}>Pakai harga ini</button></p>}
          <FormError>{err}</FormError>
          <Btn kind="primary big block" type="submit">{isNew ? 'Tambah produk' : 'Simpan perubahan'}</Btn>
          {!isNew && <Btn kind="danger" className="block" disabled={!!why} onClick={() => setDel(true)}>Hapus produk</Btn>}
          {why && <p className="note">{why}</p>}
        </Panel>
      </form>
      {del && <FormDialog title={`Hapus ${found.name}?`} submit="Hapus produk" danger onClose={() => setDel(false)} onSave={() => { const e = run((d) => removeItem(d, 'products', id), 'Produk dihapus.'); if (!e) location.hash = '#/produk'; return e }}><p>Produk ini belum punya riwayat, jadi aman dihapus. Tindakan ini tidak bisa dibatalkan.</p></FormDialog>}
    </Page>
  )
}
