import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useStore } from '../store.jsx'
import { Btn, Empty, Field, FormDialog, Money, Page, Panel, Qty, Search, Table, Tag } from '../ui.jsx'
import { priceImpact, removeItem, saveItem, setMaterialPrice, usedBy } from '../lib/laras.js'
import { pct, rp, tgl } from '../lib/format.js'

function SupplierForm({ item, onClose }) {
  const { db, run } = useStore()
  const [f, setF] = useState(item ?? { name: '', phone: '', address: '', note: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const why = item && usedBy(db, 'suppliers', item.id)
  return (
    <FormDialog title={item ? 'Ubah supplier' : 'Tambah supplier'} submit="Simpan supplier" onClose={onClose} onSave={() => run((d) => saveItem(d, 'suppliers', f), 'Supplier tersimpan.')}>
      <Field label="Nama supplier"><input value={f.name} onChange={set('name')} /></Field>
      <Field label="Nomor telepon (boleh kosong)"><input type="tel" value={f.phone} onChange={set('phone')} /></Field>
      <Field label="Alamat (boleh kosong)"><input value={f.address} onChange={set('address')} /></Field>
      <Field label="Catatan (boleh kosong)"><input value={f.note} onChange={set('note')} /></Field>
      {item && !why && <Btn kind="danger" onClick={() => { if (!run((d) => removeItem(d, 'suppliers', item.id), 'Supplier dihapus.')) onClose() }}>Hapus supplier</Btn>}
    </FormDialog>
  )
}

function MaterialForm({ item, supplierId, onClose }) {
  const { db, run, today } = useStore()
  const [f, setF] = useState(item ?? { name: '', unit: '', price: 0, min: 0, shelf: 0, supplierId, history: [] })
  const [opening, setOpening] = useState(0)
  const impact = item && f.price > 0 ? priceImpact(db, { [item.id]: f.price }) : []
  const why = item && usedBy(db, 'materials', item.id)
  const save = () => run((d) => {
    if (!f.unit.trim()) throw new Error('Isi satuan, misalnya kg atau liter.')
    if (!item) return saveItem(d, 'materials', { ...f, tgl: today, history: [{ price: f.price, tgl: today }] }, opening)
    return setMaterialPrice(saveItem(d, 'materials', { ...f, price: item.price }), item.id, f.price, today)
  }, impact.length ? `Harga bahan tersimpan. Modal ${impact.length} produk ikut berubah.` : 'Bahan tersimpan.')
  return (
    <FormDialog title={item ? `Ubah ${item.name}` : 'Tambah bahan'} submit="Simpan bahan" onClose={onClose} onSave={save}>
      <Field label="Nama bahan"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="form two">
        <Field label="Satuan"><input list="satuan" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /><datalist id="satuan">{['meter', 'kg', 'gram', 'liter', 'botol', 'pcs', 'set', 'pak'].map((u) => <option key={u} value={u} />)}</datalist></Field>
        <Field label="Harga per satuan"><Money value={f.price} onChange={(price) => setF({ ...f, price })} /></Field>
        <Field label="Batas stok menipis"><Qty value={f.min} onChange={(min) => setF({ ...f, min })} /></Field>
        <Field label="Masa simpan (hari)" hint="Kosongkan bila awet."><Qty value={f.shelf ?? 0} onChange={(shelf) => setF({ ...f, shelf })} /></Field>
        {!item && <Field label="Stok saat ini"><Qty value={opening} onChange={setOpening} /></Field>}
      </div>
      {impact.length > 0 && <p className="alert">Modal {impact.length} produk ikut berubah. Margin terendah menjadi {pct(impact[0].marginAfter)} pada {impact[0].product.name}.</p>}
      {item && <div><h3>Riwayat harga</h3><ul className="needs">{[...item.history].reverse().map((h, i) => <li key={i}><span>{tgl(h.tgl)}</span><b>{rp(h.price)}</b></li>)}</ul></div>}
      {item && !why && <Btn kind="danger" onClick={() => { if (!run((d) => removeItem(d, 'materials', item.id), 'Bahan dihapus.')) onClose() }}>Hapus bahan</Btn>}
    </FormDialog>
  )
}

export default function Suppliers() {
  const { db } = useStore()
  const [q, setQ] = useState('')
  const [dlg, setDlg] = useState(null)
  const same = (m) => db.materials.filter((x) => x.name.toLowerCase() === m.name.toLowerCase() && x.unit === m.unit)
  const match = (s) => s.toLowerCase().includes(q.trim().toLowerCase())
  const list = db.suppliers.map((s) => ({ s, mats: db.materials.filter((m) => m.supplierId === s.id && (match(m.name) || match(s.name))) })).filter(({ s, mats }) => match(s.name) || mats.length)
  const add = <Btn kind="primary" onClick={() => setDlg({ type: 's' })}><Plus size={18} weight="bold" aria-hidden="true" />Tambah supplier</Btn>
  return (
    <Page title="Supplier dan bahan" desc="Ubah satu harga bahan, modal semua produk yang memakainya ikut dihitung ulang." actions={add}>
      {db.suppliers.length > 0 && <Search label="Cari supplier atau bahan" value={q} onChange={setQ} />}
      {!list.length && <Panel><Empty title={db.suppliers.length ? 'Tidak ditemukan' : 'Belum ada supplier'} action={db.suppliers.length ? <Btn onClick={() => setQ('')}>Hapus pencarian</Btn> : add}>{db.suppliers.length ? 'Coba nama lain.' : 'Tambahkan tempat belanjamu, lalu isi bahan yang dijualnya.'}</Empty></Panel>}
      {list.map(({ s, mats }) => (
        <Panel key={s.id} title={s.name} note={[s.address, s.phone, s.note].filter(Boolean).join('. ')} actions={<div className="actions"><Btn onClick={() => setDlg({ type: 's', item: s })} aria-label={`Ubah ${s.name}`}>Ubah</Btn><Btn onClick={() => setDlg({ type: 'm', supplierId: s.id })} aria-label={`Tambah bahan untuk ${s.name}`}>Tambah bahan</Btn></div>}>
          <Table caption={`Bahan dari ${s.name}`} rows={mats} rowKey={(m) => m.id} empty={<p className="calm">Belum ada bahan dari supplier ini.</p>}
            cols={[
              { label: 'Bahan', main: true, cell: (m) => { const r = same(m); return <>{m.name} {r.length > 1 && m.price === Math.min(...r.map((x) => x.price)) && <Tag>Termurah</Tag>}</> } },
              { label: 'Harga', num: true, cell: (m) => `${rp(m.price)} per ${m.unit}` },
              { label: 'Perubahan terakhir', cell: (m) => { const h = m.history; if (h.length < 2) return 'Belum pernah berubah'; const a = h.at(-2).price; const b = h.at(-1); return `${b.price > a ? 'Naik' : 'Turun'} ${pct(Math.abs(b.price - a) / a)}, ${tgl(b.tgl)}` } },
              { label: 'Dipakai di', cell: (m) => { const n = db.products.filter((p) => p.costMode === 'resep' && p.recipe.some((r) => r.materialId === m.id)).length; return n ? `${n} produk` : 'Belum dipakai' } },
              { label: 'Tindakan', hideLabel: true, cell: (m) => <button type="button" className="link" onClick={() => setDlg({ type: 'm', item: m })} aria-label={`Ubah ${m.name}`}>Ubah harga</button> },
            ]} />
        </Panel>
      ))}
      {dlg?.type === 's' && <SupplierForm item={dlg.item} onClose={() => setDlg(null)} />}
      {dlg?.type === 'm' && <MaterialForm item={dlg.item} supplierId={dlg.supplierId} onClose={() => setDlg(null)} />}
    </Page>
  )
}
